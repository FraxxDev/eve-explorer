"""Prepara in `bundle/` i file da pubblicare nel ramo `stable`: app compilata, avvio e licenze."""
import pathlib
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
TARGET = ROOT / "bundle"
FILES = {
    "pyproject.toml": "pyproject.toml",
    "uv.lock": "uv.lock",
    "launcher/LEGGIMI.txt": "LEGGIMI.txt",
    "launcher/update.py": "launcher/update.py",
    "launcher/server.py": "launcher/server.py",
    "node_modules/@eveshipfit/dogma-engine/LICENSE": "licenze/dogma-engine.txt",
    "node_modules/@eveshipfit/sde/LICENSE": "licenze/sde.txt",
    "node_modules/@eveshipfit/sde/LICENSE.EVE": "licenze/sde-eve.txt",
}

shutil.rmtree(TARGET, ignore_errors=True)
shutil.copytree(ROOT / "dist", TARGET / "app")
for source, name in FILES.items():
    target = TARGET / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / source, target)
# I dati binari e l'app compilata vanno scaricati identici su ogni sistema.
(TARGET / ".gitattributes").write_text("* -text\n")
(TARGET / ".gitignore").write_text(".uv/\n.venv/\n__pycache__/\n")
print(f"{TARGET}: {sum(f.stat().st_size for f in TARGET.rglob('*') if f.is_file()) / 1e6:.1f} MB")
