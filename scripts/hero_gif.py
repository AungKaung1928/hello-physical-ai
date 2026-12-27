"""Build docs/ghost-arm.gif from the PNG frames written by scripts/hero_frames.mjs (needs Pillow).

Usage: python scripts/hero_gif.py <frames-dir> [docs/ghost-arm.gif]
"""
import json
import sys
from pathlib import Path

from PIL import Image

MAX_WIDTH = 720
FRAME_MS = 100  # GIF frame time; with every 6th frame of a 30 fps episode this is about 2x real speed
HOLD_MS = 1800  # wait on the largest gap and on the last frame, as the page does

src = Path(sys.argv[1])
out = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).parent.parent / "docs" / "ghost-arm.gif")
meta = json.loads((src / "frames.json").read_text())
frames = []
for shot in meta["shots"]:
    im = Image.open(src / shot["file"]).convert("RGB")
    if im.width > MAX_WIDTH:
        im = im.resize((MAX_WIDTH, round(im.height * MAX_WIDTH / im.width)), Image.LANCZOS)
    frames.append(im)
# One palette for the whole loop (from a strip of sampled frames), so colours do not flicker between frames.
sample = frames[:: max(1, len(frames) // 12)]
strip = Image.new("RGB", (sample[0].width, sample[0].height * len(sample)))
for i, im in enumerate(sample):
    strip.paste(im, (0, i * im.height))
palette = strip.quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE)
quant = [im.quantize(palette=palette, dither=Image.NONE) for im in frames]
shown = [s["frame"] for s in meta["shots"]]
last_peak = len(shown) - 1 - shown[::-1].index(meta["peak"])
durations = [HOLD_MS if i in (last_peak, len(quant) - 1) else FRAME_MS for i in range(len(quant))]
quant[0].save(out, save_all=True, append_images=quant[1:], duration=durations, loop=0, optimize=False, disposal=1)
seconds = sum(durations) / 1000
speed = meta["step"] / meta["fps"] / (FRAME_MS / 1000)
print(f"{out}: {len(quant)} frames, {quant[0].width} x {quant[0].height} px, {seconds:.1f} s loop, "
      f"{speed:.2f}x real speed, {out.stat().st_size / 1e6:.2f} MB")
