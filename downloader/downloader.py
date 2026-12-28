#!/usr/bin/env python3
"""Quick MP4: a YouTube-to-MP4 downloader that runs on your own computer.

Run it and a page opens in your browser. The first run installs what it needs
into ~/.quick-mp4, leaving the rest of the system alone.
"""
import json
import os
import re
import subprocess
import sys
import threading
import time
import uuid
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from urllib.request import urlopen

PORT = 8765
HOME = f"http://localhost:{PORT}/"
APP_DIR = Path.home() / ".quick-mp4"
VENV = APP_DIR / "venv"
SAVE_DIR = Path.home() / "Downloads"
PAGE = Path(__file__).resolve().parent / "page.html"
PACKAGES = ["yt-dlp[default]", "deno", "imageio-ffmpeg"]
UPDATE_EVERY = 24 * 3600  # YouTube changes often; an old yt-dlp stops working

# H.264 + AAC first: it plays everywhere and joins without slow re-encoding.
QUALITY = {
    "1080": {"format": "bv*+ba/b", "format_sort": ["res:1080", "vcodec:h264", "acodec:aac"]},
    "720": {"format": "bv*+ba/b", "format_sort": ["res:720", "vcodec:h264", "acodec:aac"]},
    "max": {"format": "bv*+ba[ext=m4a]/bv*+ba/b", "format_sort": ["res", "fps"]},
    "audio": {"format": "ba[ext=m4a]/ba"},
}

jobs = {}
lock = threading.Lock()
pool = ThreadPoolExecutor(max_workers=3)


# ---------- setup ----------

def ensure_packages():
    """Re-launch inside a private virtualenv, updating it at most once a day."""
    if sys.version_info < (3, 10):
        sys.exit("Python 3.10 or newer is needed: https://www.python.org/downloads/")
    python = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    stamp = APP_DIR / "last-update"
    ready = stamp.exists() and python.exists()
    if not ready or time.time() - stamp.stat().st_mtime > UPDATE_EVERY:
        print("Checking for updates..." if ready else "First-time setup, about a minute...", flush=True)
        if not python.exists():
            subprocess.run([sys.executable, "-m", "venv", "--clear", str(VENV)], check=True)
        done = subprocess.run([str(python), "-m", "pip", "install", "-q", "-U",
                               "--disable-pip-version-check", *PACKAGES])
        if done.returncode == 0:
            stamp.touch()
        elif not ready:
            sys.exit("Setup failed. Check your internet connection and try again.")
        else:
            print("Could not update; using the installed version.")
    env = {**os.environ, "QUICK_MP4_READY": "1"}
    sys.exit(subprocess.run([str(python), os.path.abspath(__file__)], env=env).returncode)


# ---------- downloading ----------

def video_id(text):
    """Return the 11-character video ID in a YouTube link, or None."""
    text = text.strip()
    if "://" not in text:
        text = "https://" + text
    try:
        url = urlparse(text)
        host = (url.hostname or "").lower()
    except ValueError:
        return None
    parts = [p for p in url.path.split("/") if p]
    found = None
    if host in ("youtu.be", "www.youtu.be"):
        found = parts[0] if parts else None
    elif host == "youtube.com" or host.endswith((".youtube.com", ".youtube-nocookie.com")):
        if len(parts) > 1 and parts[0] in ("shorts", "live", "embed", "v"):
            found = parts[1]
        else:
            found = parse_qs(url.query).get("v", [None])[0]
    return found if found and re.fullmatch(r"[\w-]{11}", found, re.ASCII) else None


def explain(error):
    text = re.sub(r"\x1b\[[0-9;]*m", "", str(error)).replace("ERROR: ", "")
    if "not a bot" in text or "429" in text:
        return "YouTube is limiting this internet connection. Wait a while or try another network."
    if "Private video" in text:
        return "This video is private."
    if "confirm your age" in text:
        return "This video is age-restricted, so it needs a signed-in account."
    if "unavailable" in text.lower():
        return "This video is unavailable."
    if "403" in text:
        return "YouTube refused the download. Close and reopen the app, then try again."
    return text[:300]


def download(job, url):
    import deno
    import imageio_ffmpeg
    import yt_dlp

    sizes = {}  # video and audio arrive as separate files

    def on_progress(d):
        if job["cancel"]:
            raise yt_dlp.utils.DownloadCancelled()
        if d["status"] not in ("downloading", "finished"):
            return
        info = d.get("info_dict") or {}
        job["title"] = info.get("title") or job["title"]
        total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
        got = d.get("downloaded_bytes") or total
        sizes[d.get("filename")] = (got, total)
        with_plan = max(job["planned"], sum(t for _, t in sizes.values()))
        if with_plan:
            percent = 100 * sum(g for g, _ in sizes.values()) / with_plan
            job["percent"] = max(job["percent"], min(99, round(percent, 1)))
        job["status"] = "downloading"
        job["speed"] = d.get("speed") or 0

    def on_post(d):
        if d["status"] == "started":
            job["status"], job["speed"] = "finishing", 0

    def plan(info, *, incomplete=False):
        job["title"] = info.get("title") or job["title"]
        if info.get("is_live"):
            return "This is a live stream. Try again once it has ended."
        return None

    suffix = "" if job["quality"] == "audio" else " %(height)sp"
    options = {
        **QUALITY[job["quality"]],
        "outtmpl": str(SAVE_DIR).replace("%", "%%") + f"/%(title).120B [%(id)s]{suffix}.%(ext)s",
        "merge_output_format": "mp4",
        "concurrent_fragment_downloads": 8,
        "windowsfilenames": True,
        "updatetime": False,
        "noplaylist": True,
        "quiet": True,
        "noprogress": True,
        "ffmpeg_location": imageio_ffmpeg.get_ffmpeg_exe(),
        "js_runtimes": {"deno": {"path": deno.find_deno_bin()}},
        "match_filter": plan,
        "progress_hooks": [on_progress],
        "postprocessor_hooks": [on_post],
    }
    if job["quality"] != "audio":
        # Only rewraps files that are not already MP4, without re-encoding.
        options["postprocessors"] = [{"key": "FFmpegVideoRemuxer", "preferedformat": "mp4"}]

    with yt_dlp.YoutubeDL(options) as ydl:
        info = ydl.extract_info(url, download=False)
        chosen = info.get("requested_formats") or [info]
        job["planned"] = sum(f.get("filesize") or f.get("filesize_approx") or 0 for f in chosen)
        if job["cancel"]:
            raise yt_dlp.utils.DownloadCancelled()
        reason = plan(info)
        if reason:
            raise RuntimeError(reason)
        result = ydl.process_ie_result(info, download=True)
    return result["requested_downloads"][0]["filepath"]


def run(job, url):
    try:
        if job["cancel"]:
            job["status"] = "cancelled"
            return
        SAVE_DIR.mkdir(parents=True, exist_ok=True)
        job["status"] = "starting"
        path = Path(download(job, url))
        job.update(file=path.name, size=path.stat().st_size, percent=100, status="done")
    except BaseException as error:  # report every failure on the page
        if job["cancel"]:
            job["status"] = "cancelled"
        else:
            job.update(status="error", error=explain(error))


def start(url, quality):
    vid = video_id(url)
    if not vid:
        raise ValueError("That doesn't look like a YouTube video link.")
    if quality not in QUALITY:
        raise ValueError("Unknown quality.")
    job = {"id": uuid.uuid4().hex, "video": vid, "title": "", "quality": quality,
           "status": "queued", "percent": 0, "speed": 0, "planned": 0, "size": 0,
           "file": "", "error": "", "cancel": False, "time": time.time()}
    with lock:
        jobs[job["id"]] = job
    pool.submit(run, job, f"https://www.youtube.com/watch?v={vid}")
    return job


def open_folder():
    if os.name == "nt":
        os.startfile(SAVE_DIR)
    else:
        subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", str(SAVE_DIR)])


# ---------- web page ----------

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, code, body, kind="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def allowed(self):
        # Stops other websites from reaching this app through the browser.
        if self.headers.get("Host") in (f"localhost:{PORT}", f"127.0.0.1:{PORT}"):
            return True
        self.reply(403, {"error": "Forbidden"})
        return False

    def do_GET(self):
        if not self.allowed():
            return
        if self.path == "/":
            self.reply(200, PAGE.read_bytes(), "text/html; charset=utf-8")
        elif self.path == "/api/jobs":
            with lock:
                listing = sorted((dict(j) for j in jobs.values()), key=lambda j: -j["time"])
            self.reply(200, {"app": "quick-mp4", "jobs": listing})
        else:
            self.reply(404, {"error": "Not found"})

    def do_POST(self):
        if not self.allowed():
            return
        # Browsers can't send this header cross-site without permission.
        if self.headers.get("X-Quick-MP4") != "1":
            return self.reply(403, {"error": "Forbidden"})
        try:
            length = min(int(self.headers.get("Content-Length") or 0), 10_000)
            body = json.loads(self.rfile.read(length) or b"{}")
            if self.path == "/api/download":
                self.reply(200, start(str(body.get("url", "")), str(body.get("quality", "1080"))))
            elif self.path == "/api/cancel":
                job = jobs.get(str(body.get("id")))
                if job:
                    job["cancel"] = True
                self.reply(200, {})
            elif self.path == "/api/open-folder":
                open_folder()
                self.reply(200, {})
            else:
                self.reply(404, {"error": "Not found"})
        except (ValueError, AttributeError, OSError) as error:
            self.reply(400, {"error": str(error)})


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != "nt"  # on Windows it would allow two copies


def already_running():
    try:
        with urlopen(f"http://127.0.0.1:{PORT}/api/jobs", timeout=2) as r:
            return json.load(r).get("app") == "quick-mp4"
    except (OSError, ValueError):
        return False


def open_page():
    """Open the page in Chrome, or in the default browser if Chrome is missing."""
    if sys.platform == "darwin":
        commands = [["open", "-a", "Google Chrome", HOME]]
    elif os.name == "nt":
        roots = [os.environ.get(k) for k in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")]
        found = [Path(r) / "Google/Chrome/Application/chrome.exe" for r in roots if r]
        commands = [[str(c), HOME] for c in found if c.exists()]
    else:
        commands = []
    for command in commands:
        try:
            if os.name == "nt":
                subprocess.Popen(command)
                return
            if subprocess.run(command, capture_output=True).returncode == 0:
                return
        except OSError:
            pass
    print(f"Chrome was not found. If no page opens, visit {HOME} in any browser.", flush=True)
    webbrowser.open(HOME)


def main():
    if not PAGE.exists():
        sys.exit(f"page.html is missing. Put it in the same folder as downloader.py: {PAGE.parent}")
    if already_running():
        open_page()
        return
    if not os.environ.get("QUICK_MP4_READY"):
        ensure_packages()
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"Port {PORT} is being used by another program.")
    print(f"Ready: {HOME}\nKeep this window open while you download. Close it to quit.", flush=True)
    open_page()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    os._exit(0)


if __name__ == "__main__":
    main()
