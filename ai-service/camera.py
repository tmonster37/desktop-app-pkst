"""One local camera, triggered by an authenticated backend event. No image retention."""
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


def recognize(frame):
    if frame is None:
        return "CAMERA_UNAVAILABLE"
    # Retry on a different detector scale only for an unreadable first crop.
    result = read_scale(frame, 416, [(0, 0)])
    if result != "PLATE_UNREADABLE":
        return result
    return read_scale(frame, 512, [(0, 0), (1, 0)])


def read_scale(frame, size, variants):
    boxes = detect(frame, size=size).xyxy[0]
    if len(boxes) != 1:
        return "PLATE_AMBIGUOUS" if len(boxes) else "PLATE_UNREADABLE"
    x, y, right, bottom = map(int, boxes[0][:4])
    crop = frame[y:bottom, x:right]
    for i, j in variants:
        text = helper.read_plate(lambda image: ocr(image, size=384), utils_rotate.deskew(crop, i, j))
        # The lower line of a two-line plate has four or five digits.
        if "-" in text and not re.fullmatch(r"[0-9]{4,5}", text.split("-", 1)[1]):
            continue
        plate = re.sub(r"[.\s-]", "", text.upper())
        if re.fullmatch(r"[0-9]{2}[A-Z][A-Z0-9]?[0-9]{4,5}", plate):
            return plate
    return "PLATE_UNREADABLE"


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


def serve(source):
    token = os.environ["PLATE_TOKEN"]
    if not re.fullmatch("[a-f0-9]{64}", token):
        raise ValueError("Invalid local token")
    lock = threading.Lock()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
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
                result = recognize(source.capture())
                payload = json.dumps(dict(eventId=event, gate=gate, result=result)).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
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
