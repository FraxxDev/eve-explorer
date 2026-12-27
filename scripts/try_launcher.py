"""Prova il file di avvio da zero, senza uv installato, poi una seconda volta. Uso: try_launcher.py <cartella nuova>"""
import os
import pathlib
import shutil
import signal
import subprocess
import sys
import time
import urllib.request

URL = "http://localhost:8377/"
WINDOWS = sys.platform == "win32"
SOURCE = pathlib.Path(__file__).resolve().parent.parent / "launcher"


def fetch(path: str = "") -> bytes:
    with urllib.request.urlopen(URL + path, timeout=3) as page:
        return page.read()


def run(folder: pathlib.Path, label: str) -> float:
    script = folder / ("avvia.bat" if WINDOWS else "avvia.sh")
    # Toglie uv dal PATH, per provare anche la sua installazione.
    clean = [p for p in os.environ["PATH"].split(os.pathsep) if not shutil.which("uv", path=p)]
    env = {**os.environ, "PATH": os.pathsep.join(clean)}
    command = [str(script)] if WINDOWS else ["sh", str(script)]
    started = time.monotonic()
    process = subprocess.Popen([*command, "--no-browser"], env=env, stdin=subprocess.DEVNULL, start_new_session=not WINDOWS)
    try:
        while True:
            try:
                assert b"EVE Explorer" in fetch()
                break
            except OSError:
                if process.poll() is not None:
                    sys.exit(f"{label}: l'avvio si è chiuso con codice {process.returncode}")
                if time.monotonic() - started > 240:
                    sys.exit(f"{label}: l'app non risponde")
                time.sleep(0.5)
        assert len(fetch("data/sde.dat")) > 1_000_000
        elapsed = time.monotonic() - started
        print(f"{label}: pronta in {elapsed:.1f} s", flush=True)
        return elapsed
    finally:
        if WINDOWS:
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
        elif process.poll() is None:
            os.killpg(process.pid, signal.SIGTERM)
        process.wait()


folder = pathlib.Path(sys.argv[1])
folder.mkdir(parents=True)
for name in ("avvia.bat", "avvia.sh"):
    shutil.copy(SOURCE / name, folder)
run(folder, "Prima apertura")
assert (folder / "EVE-Explorer/.venv").is_dir(), "manca il venv"
for n in range(3):
    assert run(folder, f"Riapertura {n + 1}") < 20, "riapertura troppo lenta"
