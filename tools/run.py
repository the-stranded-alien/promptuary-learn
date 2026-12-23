"""Runs every ```py run, ```js run, ```ts run and ```sql run example in content/ and records what it prints, in content/outputs.json.

    python3 tools/run.py            only the examples that are new or changed
    python3 tools/run.py --all      every example again
    python3 tools/run.py --check    run every example, change nothing, fail if one prints something else

Python examples use the standard library only. JavaScript and TypeScript run in Node 24 or newer. SQL runs in SQLite.
"""
import hashlib, json, os, re, sqlite3, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CONTENT = Path(__file__).parent.parent / "content"
OUT = CONTENT / "outputs.json"
ENV = {**os.environ, "PYTHONHASHSEED": "0", "COLUMNS": "100", "NO_COLOR": "1", "TZ": "UTC", "NODE_NO_WARNINGS": "1", "PYTHON_COLORS": "0"}

def key(code): return hashlib.sha256(code.strip().encode()).hexdigest()[:16]
def show(value): return "NULL" if value is None else f"{value:g}" if isinstance(value, float) else str(value)

def run_sql(code):
    """Runs the statements one by one and prints the rows of each as a table. A statement marked "-- fails" must fail."""
    db, out, statement = sqlite3.connect(":memory:", isolation_level=None), [], ""
    db.execute("PRAGMA foreign_keys = ON")
    for line in code.splitlines(keepends=True):
        statement += line
        if not sqlite3.complete_statement(statement): continue
        fails, went = "-- fails" in statement, True
        try: cursor = db.execute(statement)
        except sqlite3.Error as e:
            if not fails: raise
            out.append(f"Error: {e}"); went = False
        if went and fails: raise ValueError(f"this should have failed: {statement}")
        if went and cursor.description:
            rows = [[c[0] for c in cursor.description]] + [[show(v) for v in r] for r in cursor]
            wide = [max(len(r[i]) for r in rows) for i in range(len(rows[0]))]
            text = ["  ".join(v.ljust(w) for v, w in zip(r, wide)).rstrip() for r in rows]
            out.append("\n".join([text[0], "  ".join("-" * w for w in wide), *text[1:]]))
        statement = ""
    if statement.strip(): raise ValueError("a statement without ; at the end")
    return "\n\n".join(out)

def run(job):
    where, lang, code = job
    began = time.time()
    with tempfile.TemporaryDirectory() as folder:
        try:
            if lang == "sql": ok, text = True, run_sql(code)
            else:
                file = Path(folder, {"py": "main.py", "js": "main.mjs", "ts": "main.mts"}[lang]); file.write_text(code)
                done = subprocess.run([sys.executable if lang == "py" else "node", str(file)], capture_output=True, text=True, timeout=60, cwd=folder, env=ENV)
                ok, text = done.returncode == 0, done.stdout if done.returncode == 0 else done.stdout + done.stderr[-1500:]
        except subprocess.TimeoutExpired: ok, text = False, "took more than 60 seconds"
        except Exception as e: ok, text = False, repr(e)
    return where, key(code), {"ok": ok, "out": text.rstrip()}, time.time() - began

jobs = {}
for file in sorted(CONTENT.glob("[0-9][0-9]-*.md")):
    for lesson in re.split(r"^=== ", file.read_text(), flags=re.M)[1:]:
        for lang, code in re.findall(r"^```(py|js|ts|sql) run ?.*\n([\s\S]*?)^```$", lesson, flags=re.M):
            code = code.removesuffix("\n")
            jobs[key(code)] = (lesson.split("|")[0].strip(), lang, code)

saved = json.loads(OUT.read_text()) if OUT.exists() else {}
again = {"--all", "--check"} & set(sys.argv)
todo = [job for k, job in jobs.items() if again or not saved.get(k, {}).get("ok")]
new, failed = {}, 0
with ThreadPoolExecutor(max(2, min(6, (os.cpu_count() or 4) // 2))) as pool:
    for where, k, result, took in pool.map(run, todo):
        new[k] = result
        changed = "--check" in sys.argv and saved.get(k, {}).get("out") != result["out"]
        if not result["ok"] or changed or took > 10 or not result["out"]:
            print(f"{'✘' if not result['ok'] or changed else '•'} {where} ({took:.0f} s){' prints something else now' if changed else ''}\n{result['out'][-900:] if not result['ok'] or changed else ''}")
        failed += not result["ok"] or changed
if "--check" not in sys.argv:
    OUT.write_text(json.dumps({k: new.get(k) or saved[k] for k in jobs if k in new or k in saved}, indent=0, ensure_ascii=False, sort_keys=True) + "\n")
print(f"{len(todo)} run, {len(jobs) - len(todo)} unchanged, {failed} failed")
sys.exit(1 if failed else 0)
