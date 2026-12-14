"""Run the isolated visual preview on loopback; Python 3, no dependencies."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

root = Path(__file__).resolve().parent
url = "http://127.0.0.1:8775/"
try:
    httpd = ThreadingHTTPServer(("127.0.0.1", 8775), partial(SimpleHTTPRequestHandler, directory=root))
except OSError as exc:
    raise SystemExit(f"Could not start private golf preview on port 8775: {exc}") from exc
with httpd:
    print(f"AI Golf Masters Preview: {url} (Ctrl+C to stop)", flush=True)
    webbrowser.open(url)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
