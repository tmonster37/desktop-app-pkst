"""Integration test only. Select images with a private test control file."""
from camera import cv2, lab, serve, Path, os


class Images:
    def capture(self):
        name = Path(os.environ["PLATE_TEST_CONTROL"]).read_text(encoding="utf-8").strip()
        if name not in ("Tgmt_0368", "Tgmt_0392"):
            return None
        return cv2.imread(str(lab / "thao/tests/images/cars" / (name + ".png")))


serve(Images())
