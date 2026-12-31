"""Build src/data/replay_ep40.json: one real SO-ARM100 episode and its MuJoCo replays at command delay 0..5 frames.

Same replay as so-arm100-sim, with the `middle` joint offsets and directions and the dynamics fitted for them
(runs/zero_offsets_fit.json; how the set was chosen: docs/DETAILS.md there, correction of 2026-12-31), plus side-view
link positions from MuJoCo forward kinematics so the app can draw the arm. Run from this repo with so-arm100-sim on
PYTHONPATH and a Python that has mujoco, numpy, pandas, pyarrow:

    PYTHONPATH=../ml/so-arm100-sim python scripts/export_replay.py PATH/file-000.parquet ../ml/so-arm100-sim
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import mujoco
import numpy as np

from so_arm100_sim import real_replay as R
from so_arm100_sim.scene import ARM_JOINTS

ap = argparse.ArgumentParser()
ap.add_argument("parquet")
ap.add_argument("sim_repo")
ap.add_argument("--episode", type=int, default=40)
ap.add_argument("--max-delay", type=int, default=5)
ap.add_argument("--out", default="src/data/replay_ep40.json")
a = ap.parse_args()

sim_repo = Path(a.sim_repo)
FIT = "runs/zero_offsets_fit.json"
fit = json.loads((sim_repo / FIT).read_text())["cells"]["pickplace, middle"]["fit"]
assert a.episode not in fit["train_episodes"]
action, state = R.load_episodes(a.parquet)[a.episode]
sign, off = np.array(fit["sign"], float), np.deg2rad(fit["offset_deg"])
model = R.build(R.Params(**fit["fitted"]))
data = mujoco.MjData(model)
q_cmd, q_real = R.to_sim(action, sign, off), R.to_sim(state, sign, off)
CHAIN = ["Upper_Arm", "Lower_Arm", "Wrist_Pitch_Roll", "Fixed_Jaw"]  # shoulder, elbow, wrist, gripper bodies
bid = [model.body(n).id for n in CHAIN]


def side_view(q):
    """Per frame: (r, z) in mm of each chain body, r = distance from the base's vertical axis (the arm's own plane)."""
    out = []
    for row in q:
        data.qpos[:] = row
        mujoco.mj_kinematics(model, data)
        p = data.xpos[bid]
        out.append([[round(float(np.hypot(x, y)) * 1000, 1), round(float(z) * 1000, 1)] for x, y, z in p])
    return out


def deg(q):
    return np.rad2deg((q[:, :5] - off) / sign).round(2).tolist()


# MJCF uses local wxyz quaternions. Preserve the body hierarchy and calibrated zero angles.
rig = []
for i, name in enumerate(["Rotation_Pitch", *CHAIN, "Moving_Jaw"]):
    body = model.body(name)
    joint = model.joint(i)
    assert body.parentid[0] == model.body(rig[-1]["name"] if rig else "Base").id
    assert joint.bodyid[0] == body.id and not joint.pos.any()
    rig.append({"name": name, "position": body.pos.tolist(), "wxyz": body.quat.tolist(),
                "axis": joint.axis.tolist(), "offset": float(off[i]) if i < len(off) else 0, "sign": int(sign[i]) if i < len(off) else 1})


def jaw(q):
    return np.rad2deg(q[:, 5]).round(3).tolist()


sim = {}
for d in range(a.max_delay + 1):
    q = R.replay(model, q_cmd, q_real[0], fps=30, delay=d)
    sim[str(d)] = {"deg": deg(q), "jaw_deg": jaw(q), "err_deg": R.tracking_error(q, q_real).round(4).tolist(), "arm_mm": side_view(q)}
commit = subprocess.run(["git", "-C", str(sim_repo), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
dirty = subprocess.run(["git", "-C", str(sim_repo), "status", "--porcelain", "so_arm100_sim", FIT],
                       capture_output=True, text=True, check=True).stdout.strip()
assert not dirty, "so-arm100-sim has uncommitted changes in the files this export reads"
out = {
    "_source": {"repo": "so-arm100-sim", "commit": commit, "files": [FIT, "so_arm100_sim/real_replay.py"],
                "generated_by": "scripts/export_replay.py", "dataset_file": Path(a.parquet).name,
                "dataset_sha256": hashlib.sha256(Path(a.parquet).read_bytes()).hexdigest(), "mujoco": mujoco.__version__},
    "episode": a.episode, "fps": 30, "joints": list(ARM_JOINTS), "fitted": fit["fitted"], "offset_set": "middle", "train_episodes": fit["train_episodes"],
    "rig": rig, "real_jaw_deg": jaw(q_real), "real_deg": deg(q_real), "real_arm_mm": side_view(q_real), "sim_by_delay": sim,
}
Path(a.out).write_text(json.dumps(out, separators=(",", ":")))
print(a.out, len(action), "frames;", {d: round(float(np.mean(v["err_deg"])), 3) for d, v in sim.items()})
