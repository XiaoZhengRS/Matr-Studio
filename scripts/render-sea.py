"""Rebuild the silent VP9 sea sample locally. The application plays the bundled clip directly.

Requires Python 3.9+, FFmpeg with libvpx-vp9, and GCC with OpenMP or the MSVC x64 developer shell.
Run python scripts/render-sea.py [--preview 1.5] [--ffmpeg path/to/ffmpeg]
"""

import argparse
from pathlib import Path
import shutil
import subprocess


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preview", type=float, help="Render one PNG at this time in seconds")
    parser.add_argument("--ffmpeg", default="ffmpeg")
    args = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    work = root / "tmp/video"
    work.mkdir(parents=True, exist_ok=True)
    exe = work / "render.exe"
    source = root / "scripts/sea.cpp"
    if shutil.which("cl"):
        compiler = ["cl", "/nologo", "/std:c++17", "/EHsc", "/utf-8", "/O2", "/fp:fast", "/openmp"]
        compiler.extend([str(source), "/Fe:" + str(exe)])
    else:
        compiler = ["g++", "-std=c++17", "-O3", "-ffast-math", "-fopenmp", str(source), "-o", str(exe)]
    subprocess.run(compiler, cwd=work, check=True)

    render = [str(exe)]
    encode = [
        args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
        "-pix_fmt", "rgb24", "-s:v", "960x540", "-r", "24", "-i", "pipe:0",
    ]
    if args.preview is not None:
        render.append(str(args.preview))
        encode.extend(["-frames:v", "1", str(work / "preview.png")])
    else:
        encode.extend([
            "-an", "-pix_fmt", "yuv420p", "-c:v", "libvpx-vp9", "-tile-columns", "2",
            "-threads", "8", "-row-mt", "1", "-speed", "3", "-crf", "24",
            "-b:v", "3000k", str(work / "sea.webm"),
        ])

    with subprocess.Popen(render, stdout=subprocess.PIPE) as renderer:
        subprocess.run(encode, stdin=renderer.stdout, check=True)
        if renderer.wait():
            raise SystemExit("Unable to render the scene")
    if args.preview is None:
        (work / "sea.webm").replace(root / "src/assets/sea.webm")


if __name__ == "__main__":
    main()
