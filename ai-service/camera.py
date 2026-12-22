"""One local camera, triggered by an authenticated backend event. No image retention."""
import base64
from datetime import datetime, timezone
import json
import os
import re
import secrets
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import cv2
import torch

lab = Path(os.environ["PLATE_LAB"]).resolve()
os.chdir(lab)
os.environ.update(YOLOV5_CONFIG_DIR=str(lab / "cfg"), MPLCONFIGDIR=str(lab / "cfg"))
sys.path[:0] = [str(lab / "v5"), str(lab / "vn")]
from models import common, yolo
from function import helper, utils_rotate

torch.set_num_threads(4)
cv2.setNumThreads(1)
nn = torch.nn
torch.serialization.add_safe_globals([
    nn.ModuleList, nn.Sequential, nn.Conv2d, nn.BatchNorm2d, nn.Upsample,
    nn.SiLU, nn.MaxPool2d, set, common.Bottleneck, common.C3, common.Conv,
    common.Concat, common.SPPF, yolo.Detect, (yolo.Model, "models.yolo.Model")
])


def load(name):
    path = lab / "vn/model" / ("LP_" + name + ".pt")
    net = torch.load(path, map_location="cpu", weights_only=True)["model"].float().eval()
    return common.AutoShape(net.fuse())


detect, ocr = load("detector"), load("ocr")
ocr.conf = .60


PLATE_PATTERN = re.compile(r"[0-9]{2}[A-Z][A-Z0-9]?[0-9]{4,5}")


def analyze(frame):
    if frame is None:
        return {"result": "CAMERA_UNAVAILABLE", "boxes": []}
    # Retry on a different detector scale only for an unreadable first crop.
    analysis = read_scale(frame, 416, [(0, 0)])
    if analysis["result"] != "PLATE_UNREADABLE":
        return analysis
    return read_scale(frame, 512, [(0, 0), (1, 0)])


def recognize(frame):
    return analyze(frame)["result"]


def read_scale(frame, size, variants):
    rows = detect(frame, size=size).xyxy[0]
    boxes = []
    for row in rows:
        x1, y1, x2, y2, conf = row[:5]
        boxes.append({
            "x1": max(0, int(x1)),
            "y1": max(0, int(y1)),
            "x2": max(0, int(x2)),
            "y2": max(0, int(y2)),
            "confidence": round(float(conf), 4),
        })
    if len(boxes) != 1:
        return {
            "result": "PLATE_AMBIGUOUS" if len(boxes) else "PLATE_UNREADABLE",
            "boxes": boxes,
        }
    b = boxes[0]
    crop = frame[b["y1"]:b["y2"], b["x1"]:b["x2"]]
    if crop.size == 0:
        return {"result": "PLATE_UNREADABLE", "boxes": boxes}
    for i, j in variants:
        text = helper.read_plate(lambda image: ocr(image, size=384), utils_rotate.deskew(crop, i, j))
        # The lower line of a two-line plate has four or five digits.
        if "-" in text and not re.fullmatch(r"[0-9]{4,5}", text.split("-", 1)[1]):
            continue
        plate = re.sub(r"[.\s-]", "", text.upper())
        if PLATE_PATTERN.fullmatch(plate):
            return {"result": plate, "boxes": boxes}
    return {"result": "PLATE_UNREADABLE", "boxes": boxes}


def render_preview(frame, analysis):
    h, w = frame.shape[:2]
    max_w = 640
    scale = min(1.0, max_w / float(w)) if w > 0 else 1.0
    out_w = max(1, int(round(w * scale)))
    out_h = max(1, int(round(h * scale)))
    canvas = cv2.resize(frame, (out_w, out_h)) if scale < 1.0 else frame.copy()

    result = analysis.get("result", "PLATE_UNREADABLE")
    is_valid = bool(PLATE_PATTERN.fullmatch(result))
    # Deep Teal BGR (166, 184, 20) when recognized; Amber BGR (11, 158, 245) otherwise.
    color = (166, 184, 20) if is_valid else (11, 158, 245)

    scaled_boxes = []
    for box in analysis.get("boxes", []):
        x1 = max(0, min(out_w - 1, int(round(box["x1"] * scale))))
        y1 = max(0, min(out_h - 1, int(round(box["y1"] * scale))))
        x2 = max(0, min(out_w - 1, int(round(box["x2"] * scale))))
        y2 = max(0, min(out_h - 1, int(round(box["y2"] * scale))))
        conf = float(box.get("confidence", 0.0))
        scaled_boxes.append({"x1": x1, "y1": y1, "x2": x2, "y2": y2, "confidence": round(conf, 4)})
        cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)

        pct = int(round(conf * 100))
        if is_valid:
            label = f"{result} ({pct}%)"
        elif result == "PLATE_AMBIGUOUS":
            label = f"Nhieu bien ({pct}%)"
        else:
            label = f"Chua doc ro ({pct}%)"

        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = 0.55
        thickness = 2
        (tw, th), baseline = cv2.getTextSize(label, font, font_scale, thickness)
        pad_x, pad_y = 6, 4
        pill_top = y1 - th - baseline - pad_y * 2
        if pill_top < 0:
            pill_top = y1
        pill_bottom = min(out_h - 1, pill_top + th + baseline + pad_y * 2)
        pill_right = min(out_w - 1, x1 + tw + pad_x * 2)
        cv2.rectangle(canvas, (x1, pill_top), (pill_right, pill_bottom), color, -1)
        text_color = (255, 255, 255) if is_valid else (18, 28, 30)
        cv2.putText(
            canvas,
            label,
            (x1 + pad_x, pill_bottom - baseline - pad_y),
            font,
            font_scale,
            text_color,
            thickness,
            cv2.LINE_AA,
        )

    ok, encoded = cv2.imencode(".jpg", canvas, [int(cv2.IMWRITE_JPEG_QUALITY), 78])
    image_data_url = (
        "data:image/jpeg;base64," + base64.b64encode(encoded.tobytes()).decode("ascii")
        if ok
        else None
    )
    return image_data_url, scaled_boxes, out_w, out_h


class Webcam:
    def __init__(self):
        self.ready = threading.Condition()
        self.frame = None
        self.seq = 0
        threading.Thread(target=self.stream, daemon=True).start()

    def stream(self):
        while True:
            cam = cv2.VideoCapture(int(os.getenv("PLATE_CAMERA", "0")))
            try:
                while cam.isOpened():
                    ok, frame = cam.read()
                    if not ok:
                        break
                    with self.ready:
                        self.frame = frame
                        self.seq += 1
                        self.ready.notify_all()
            finally:
                cam.release()
            time.sleep(3)

    def capture(self):
        with self.ready:
            previous = self.seq
            if self.ready.wait_for(lambda: self.seq > previous, timeout=.35):
                return self.frame

    def latest(self):
        with self.ready:
            return None if self.frame is None else self.frame.copy()


def serve(source):
    token = os.environ["PLATE_TOKEN"]
    if not re.fullmatch("[a-f0-9]{64}", token):
        raise ValueError("Invalid local token")
    lock = threading.Lock()
    state_lock = threading.Lock()
    last_analysis = {"result": "PLATE_UNREADABLE", "boxes": []}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send_json(self, code, data):
            payload = json.dumps(data).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            path = self.path.split("?", 1)[0]
            if path != "/preview" or not secrets.compare_digest(
                    self.headers.get("Authorization", ""), "Bearer " + token):
                return self.send_error(403)
            captured_at = datetime.now(timezone.utc).isoformat()
            getter = getattr(source, "latest", source.capture)
            frame = getter()
            if frame is None:
                return self.send_json(200, {
                    "ok": True,
                    "imageDataUrl": None,
                    "result": "CAMERA_UNAVAILABLE",
                    "plate": None,
                    "boxes": [],
                    "width": 0,
                    "height": 0,
                    "inferenceMs": 0,
                    "capturedAt": captured_at,
                    "busy": False,
                })
            busy = False
            inference_ms = 0
            if lock.acquire(False):
                try:
                    t0 = time.perf_counter()
                    current = analyze(frame)
                    inference_ms = int(round((time.perf_counter() - t0) * 1000))
                    with state_lock:
                        last_analysis["result"] = current["result"]
                        last_analysis["boxes"] = current["boxes"]
                finally:
                    lock.release()
            else:
                busy = True
                with state_lock:
                    current = {
                        "result": last_analysis["result"],
                        "boxes": list(last_analysis["boxes"]),
                    }
            try:
                image_data_url, scaled_boxes, out_w, out_h = render_preview(frame, current)
                result = current["result"]
                plate = result if PLATE_PATTERN.fullmatch(result) else None
                self.send_json(200, {
                    "ok": True,
                    "imageDataUrl": image_data_url,
                    "result": result,
                    "plate": plate,
                    "boxes": scaled_boxes,
                    "width": out_w,
                    "height": out_h,
                    "inferenceMs": inference_ms,
                    "capturedAt": captured_at,
                    "busy": busy,
                })
            except ConnectionError:
                pass

        def do_POST(self):
            if self.path != "/scan" or not secrets.compare_digest(
                    self.headers.get("Authorization", ""), "Bearer " + token):
                return self.send_error(403)
            try:
                length = int(self.headers["Content-Length"])
                if not 0 < length < 256:
                    raise ValueError()
                data = json.loads(self.rfile.read(length))
                event = str(uuid.UUID(data["eventId"]))
                gate = data["gate"]
                if gate not in ("IN", "OUT"):
                    raise ValueError()
            except (ValueError, TypeError, KeyError, AttributeError):
                return self.send_error(400)
            if not lock.acquire(False):
                return self.send_error(409)
            try:
                current = analyze(source.capture())
                with state_lock:
                    last_analysis["result"] = current["result"]
                    last_analysis["boxes"] = current["boxes"]
                self.send_json(200, dict(eventId=event, gate=gate, result=current["result"]))
            except ConnectionError:
                pass
            finally:
                lock.release()

    import numpy as np
    detect(np.zeros((480, 640, 3), dtype=np.uint8), size=512)
    ocr(np.zeros((100, 200, 3), dtype=np.uint8), size=384)
    server = ThreadingHTTPServer(("127.0.0.1", 18357), Handler)
    print("READY", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    serve(Webcam())
