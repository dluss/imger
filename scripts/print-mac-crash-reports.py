"""Prints recent macOS crash reports in readable form, for CI failure logs.

macOS writes a .ips report for every process that dies from a signal. The
report names the crash reason (including Chromium/V8 fatal-error messages in
"asi") and the crashing thread's stack, which the signal alone does not.
"""
import glob
import json
import os
import time

MAX_AGE_SECONDS = 60 * 60
MAX_FRAMES = 40

directories = [
    os.path.expanduser("~/Library/Logs/DiagnosticReports"),
    "/Library/Logs/DiagnosticReports",
]
reports = sorted(
    (
        path
        for directory in directories
        for path in glob.glob(os.path.join(directory, "**", "*.ips"), recursive=True)
        if time.time() - os.path.getmtime(path) < MAX_AGE_SECONDS
    ),
    key=os.path.getmtime,
)

if not reports:
    print("No crash reports from the last hour.")

for path in reports:
    print(f"\n===== {path}")
    with open(path, encoding="utf-8", errors="replace") as handle:
        header_line, _, body_text = handle.read().partition("\n")
    try:
        header = json.loads(header_line)
        body = json.loads(body_text)
    except json.JSONDecodeError:
        print(body_text[:20000])
        continue

    print(f"process:     {body.get('procName', header.get('name'))} ({body.get('cpuType', '')})")
    print(f"os:          {header.get('os_version', '')}")
    print(f"exception:   {json.dumps(body.get('exception', {}))}")
    print(f"termination: {json.dumps(body.get('termination', {}))}")
    if body.get("asi"):
        print(f"crash info:  {json.dumps(body['asi'], indent=2)}")
    if body.get("ktriageinfo"):
        print(f"kernel:      {body['ktriageinfo']}")

    images = body.get("usedImages", [])
    threads = body.get("threads", [])
    faulting = body.get("faultingThread", 0)
    if faulting >= len(threads):
        continue
    thread = threads[faulting]
    print(f"crashed thread {faulting}: {thread.get('name', thread.get('queue', ''))}")
    for index, frame in enumerate(thread.get("frames", [])[:MAX_FRAMES]):
        image = images[frame["imageIndex"]] if frame.get("imageIndex", -1) < len(images) else {}
        name = image.get("name") or os.path.basename(image.get("path", "?"))
        symbol = frame.get("symbol", "")
        location = f"+{frame['symbolLocation']}" if "symbolLocation" in frame else ""
        print(f"  {index:2d} {name:40s} {symbol}{location}  (offset {frame.get('imageOffset', '?')})")
