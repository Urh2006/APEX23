"""Build the portable Windows release straight from tracked game files."""
import hashlib
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

version = Path("VERSION").read_text().strip()
if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
    raise ValueError("Invalid version")
if f"Demo {version}'" not in Path("src/main.mjs").read_text(encoding="utf-8"):
    raise ValueError("Update the in-game version before packaging")

files = subprocess.check_output(["git", "ls-files", "-z", "--", "src", "Apex23.exe",
                                 ":(glob)*.dll", ":(glob)*.txt", "NVDA-Controller.md"]).decode().split("\0")[:-1]
files.append("VERSION")
for name in files:
    for part in name.split("/"):
        if (not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*", part) or part.endswith(".")
                or re.match(r"(?i)(con|prn|aux|nul|com\d|lpt\d)(\.|$)", part)):
            raise ValueError(f"Unsupported Windows update path: {name}")
if len(set(f.lower() for f in files)) != len(files):
    raise ValueError("Duplicate archive entry")
target = Path(f"APEX23-Windows-{version}.zip")
with ZipFile(target, "x", ZIP_DEFLATED) as z:
    z.write("Launcher.exe", "Apex23.exe")
    hashes = []
    for name in sorted(files):
        data = Path(name).read_bytes()
        hashes.append(hashlib.sha256(data).hexdigest() + "  " + name)
        z.writestr("Game/" + name, data)
    z.writestr("Game/files.sha256", "\n".join(hashes) + "\n")
with ZipFile(target) as z:
    if z.testzip() is not None:
        raise ValueError("ZIP verification failed")
print(target, len(files), "game files", hashlib.sha256(target.read_bytes()).hexdigest())
