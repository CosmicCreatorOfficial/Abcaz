"""Step 3: find the head, eyes and chin through the whole cut, and the space left for graphics.
    ~/.video-skill/bin/python scripts/measure.py <edit-name>
Writes measure.json and measure.png (look at it: the red box is the face, green is free space)."""
import json, os, sys

os.environ.setdefault("GLOG_minloglevel", "3")
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")
import cv2
import mediapipe as mp

W, H = 1080, 1920
SAFE = {"x": 90, "y": 285, "w": 900, "h": 1350}  # inside Instagram's 4:5 preview
GAP = 30  # px between the face and any graphic
SAFE_BOTTOM = SAFE["y"] + SAFE["h"]

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "edits", sys.argv[1])
cap = cv2.VideoCapture(os.path.join(root, "cut.mp4"))
fps = cap.get(cv2.CAP_PROP_FPS)
total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
step = max(1, round(max(fps / 3, total / 240)))  # about 3 looks a second, 240 at most
mesh = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, min_detection_confidence=0.4)
far = mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.4)

samples, looked, keep_img = [], 0, None
f = -1
while cap.grab():
    f += 1
    if f % step:
        continue
    img = cv2.resize(cap.retrieve()[1], (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    looked += 1
    rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    m = mesh.process(rgb).multi_face_landmarks
    if m:
        p = m[0].landmark
        xs, ys = [q.x * W for q in p], [q.y * H for q in p]
        brow, chin = min(ys), max(ys)
        eyes = [p[i].y * H for i in (33, 133, 159, 145, 263, 362, 386, 374)]
        left, right = min(xs), max(xs)
    else:
        d = far.process(rgb).detections
        if not d:
            continue
        b = d[0].location_data.relative_bounding_box
        k = d[0].location_data.relative_keypoints
        left, right = b.xmin * W, (b.xmin + b.width) * W
        chin = (b.ymin + b.height) * H
        brow = b.ymin * H
        eyes = [k[0].y * H, k[1].y * H]
    face = chin - brow
    samples.append({
        "frame": f,
        "headTop": round(brow - 0.35 * face),  # the mesh stops at the forehead: leave room for hair
        "eyes": [round(min(eyes)), round(max(eyes))],
        "chin": round(chin),
        "left": round(left - 0.12 * face),
        "right": round(right + 0.12 * face),
    })
    keep_img = img

out = {"safe": SAFE, "looked": looked, "found": len(samples), "samples": samples}
if samples:
    face = {
        "headTop": max(0, min(s["headTop"] for s in samples)),
        "eyes": [min(s["eyes"][0] for s in samples), max(s["eyes"][1] for s in samples)],
        "chin": min(H, max(s["chin"] for s in samples)),
        "left": max(0, min(s["left"] for s in samples)),
        "right": min(W, max(s["right"] for s in samples)),
    }
    out["face"] = face
    top_h = face["headTop"] - GAP - SAFE["y"]
    low_y = max(SAFE["y"], face["chin"] + GAP)
    out["zones"] = {
        "top": {"x": SAFE["x"], "y": SAFE["y"], "w": SAFE["w"], "h": top_h} if top_h >= 140 else None,
        "bottom": {"x": SAFE["x"], "y": low_y, "w": SAFE["w"], "h": SAFE_BOTTOM - low_y} if SAFE_BOTTOM - low_y >= 220 else None,
    }
else:
    out["face"] = None
    out["zones"] = {
        "top": {"x": SAFE["x"], "y": SAFE["y"], "w": SAFE["w"], "h": 420},
        "bottom": {"x": SAFE["x"], "y": 1200, "w": SAFE["w"], "h": SAFE_BOTTOM - 1200},
    }

# Captions sit in the lower zone, or as low as the safe area allows when the face fills the frame.
b = out["zones"]["bottom"]
out["captionY"] = round(min(max(b["y"] + 110, 1400), SAFE_BOTTOM - 110)) if b else SAFE_BOTTOM - 110
json.dump(out, open(os.path.join(root, "measure.json"), "w"), indent=1)

keep_img = img if keep_img is None else keep_img
box = lambda x, y, w, h, c, t: cv2.rectangle(keep_img, (int(x / 2), int(y / 2)), (int((x + w) / 2), int((y + h) / 2)), c, t // 2)
box(SAFE["x"], SAFE["y"], SAFE["w"], SAFE["h"], (255, 255, 255), 3)
for z in out["zones"].values():
    if z:
        box(z["x"], z["y"], z["w"], z["h"], (80, 220, 80), 6)
if out["face"]:
    f = out["face"]
    box(f["left"], f["headTop"], f["right"] - f["left"], f["chin"] - f["headTop"], (40, 40, 230), 6)
cv2.imwrite(os.path.join(root, "measure.png"), keep_img)

print(f"Face found in {len(samples)} of {looked} frames checked.")
if out["face"]:
    print("Head top {headTop}, eyes {eyes[0]}-{eyes[1]}, chin {chin}, sides {left}-{right}".format(**out["face"]))
else:
    print("No face found. Graphics use the default zones, so look at measure.png before placing any.")
for n, z in out["zones"].items():
    print(f"  {n} zone: " + (f"{z['w']}x{z['h']} at y={z['y']}" if z else "none (the face is too close to that edge)"))
print(f"  captions centred at y={out['captionY']}")
