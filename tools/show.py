"""Prints the recorded output of the examples of one or more modules, to compare with the text.   uv run tools/show.py 03 04"""
import hashlib, json, re, sys
from pathlib import Path
C = Path(__file__).parent.parent / "content"; saved = json.loads((C / "outputs.json").read_text())
for start in sys.argv[1:]:
    for f in sorted(C.glob(f"{start}-*.md")):
        for lesson in re.split(r"^=== ", f.read_text(), flags=re.M)[1:]:
            for title, code in re.findall(r"^```py run ?(.*)\n([\s\S]*?)^```$", lesson, flags=re.M):
                print(f"## {lesson.split('|')[0].strip()}: {title}\n{saved[hashlib.sha256(code.strip().encode()).hexdigest()[:16]]['out'][:900]}")
