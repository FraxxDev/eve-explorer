# /// script
# requires-python = ">=3.12"
# dependencies = ["dulwich>=1.2.22,<2"]
# ///
"""Installa o aggiorna EVE Explorer da GitHub. Usa git tramite dulwich, quindi git può anche mancare.

Uso: update.py <cartella dell'app>
La prima volta il file di avvio lo esegue direttamente da GitHub (dipendenze qui sopra),
poi dalla cartella dell'app con il venv descritto in pyproject.toml.
I messaggi sono in italiano e in inglese: qui la lingua scelta nell'app non si conosce.
"""
import os
import pathlib
import sys

from dulwich import porcelain
from dulwich.client import get_transport_and_path
from dulwich.config import ConfigDict
from dulwich.repo import Repo

SOURCE = os.environ.get("EVE_SOURCE", "https://github.com/FraxxDev/eve-explorer.git")
BRANCH = os.environ.get("EVE_BRANCH", "stable")
REF = f"refs/heads/{BRANCH}".encode()
TIMEOUT = b"20"
# Scritto solo a lavoro finito: un aggiornamento interrotto viene ripetuto all'avvio dopo.
MARKER = "eve-installed"


def open_repo(home: pathlib.Path) -> Repo:
    if not (home / ".git").exists():
        home.mkdir(parents=True, exist_ok=True)
        repo = Repo.init(str(home))
        repo.refs.set_symbolic_ref(b"HEAD", REF)
        return repo
    repo = Repo(str(home))
    if not (home / ".git" / MARKER).exists() and REF not in repo.refs.follow(b"HEAD")[0]:
        raise RuntimeError(f"{home} contiene un altro progetto git: non lo tocco / holds another git project: left untouched")
    return repo


def update(home: pathlib.Path) -> bool:
    """Porta la cartella all'ultima versione pubblicata. Restituisce True se è cambiata."""
    with open_repo(home) as repo:
        marker = home / ".git" / MARKER
        installed = marker.read_text().strip().encode() if marker.exists() else b""

        def wanted(refs, depth=None):
            if REF not in refs:
                raise RuntimeError(f"la versione «{BRANCH}» non esiste / version not found")
            return [] if refs[REF] == installed else [refs[REF]]

        config = ConfigDict()
        config.set((b"http",), b"timeout", TIMEOUT)
        client, path = get_transport_and_path(SOURCE, config=config)
        latest = client.fetch(path, repo, determine_wants=wanted, depth=1).refs[REF]
        if latest == installed:
            return False
        repo.refs.set_symbolic_ref(b"HEAD", REF)
        porcelain.reset(repo, "hard", latest)
        marker.write_text(latest.decode())
        return True


def main() -> None:
    home = pathlib.Path(sys.argv[1]).resolve()
    first = not (home / "app" / "index.html").exists()
    print("Scarico EVE Explorer… / Downloading…" if first else "Controllo gli aggiornamenti… / Checking for updates…", flush=True)
    try:
        changed = update(home)
    except Exception as error:  # Senza rete si usa la versione già installata.
        if first:
            sys.exit(f"Installazione non riuscita / Installation failed: {error}")
        print(f"Aggiornamento saltato, uso la versione già installata / Update skipped, using the installed version ({type(error).__name__})")
        return
    if not first:
        print("Aggiornato all'ultima versione. / Updated." if changed else "Hai già l'ultima versione. / Already up to date.")


if __name__ == "__main__":
    main()
