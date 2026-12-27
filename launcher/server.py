"""Server locale di EVE Explorer: serve solo i file dell'app, solo a questo PC."""
import http.server
import pathlib
import socketserver
import sys
import threading
import urllib.request
import webbrowser

PORT = 8377
URL = f"http://localhost:{PORT}/"
HOME = pathlib.Path(__file__).resolve().parent.parent
# Installata: `app`. Nel progetto di sviluppo: `dist`, creata da `npm run build`.
ROOT = next((d for d in (HOME / "app", HOME / "dist") if d.is_dir()), HOME / "app")
TYPES = {".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".svg": "image/svg+xml", ".dat": "application/octet-stream"}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    # Su Windows il riuso dell'indirizzo permetterebbe due server sulla stessa porta.
    allow_reuse_address = sys.platform != "win32"

    def server_bind(self):
        # Quello di HTTPServer cerca il nome del PC in rete: su macOS può bloccarsi per 35 secondi.
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = "localhost", PORT


def already_running() -> bool:
    try:
        with urllib.request.urlopen(URL, timeout=2) as page:
            return b"EVE Explorer" in page.read(4000)
    except OSError:
        return False


def main() -> None:
    show = "--no-browser" not in sys.argv
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        if not already_running():
            sys.exit(f"La porta {PORT} è occupata da un altro programma: chiudilo e riprova.\nPort {PORT} is used by another program: close it and try again.")
        print("EVE Explorer è già aperto. / Already running.")
        if show:
            webbrowser.open(URL)
        return
    print(f"EVE Explorer è attivo su {URL}\nLascia aperta questa finestra. Per chiudere premi Ctrl+C.\nKeep this window open. Press Ctrl+C to quit.", flush=True)
    if show:
        threading.Timer(0.4, webbrowser.open, [URL]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nChiuso. / Closed.")


if __name__ == "__main__":
    main()
