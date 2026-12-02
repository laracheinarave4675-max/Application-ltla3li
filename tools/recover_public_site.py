# Rebuild a local copy of the currently deployed public site.
# This intentionally overwrites matching files in the repository. Always back up
# your working tree first and pass --confirm-overwrite explicitly.
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

BASE = os.environ.get(
    "OTLAALY_RECOVERY_BASE",
    "https://otla3li-community.onrender.com",
).rstrip("/")
ROOT = Path(__file__).resolve().parents[1]
UA = "Otlaaly-Published-Site-Recovery/2.0"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=35) as response:
        return response.read(), response.headers.get("Content-Type", "")


def local(raw, current):
    raw = raw.strip()
    if not raw or raw.startswith(("data:", "mailto:", "tel:", "javascript:", "#")):
        return None
    url = urllib.parse.urljoin(current, raw)
    parsed = urllib.parse.urlparse(url)
    base = urllib.parse.urlparse(BASE)
    if parsed.scheme not in ("http", "https") or parsed.netloc != base.netloc:
        return None
    return urllib.parse.urlunparse((parsed.scheme, parsed.netloc, parsed.path, "", "", ""))


def target(url):
    name = urllib.parse.unquote(urllib.parse.urlparse(url).path).lstrip("/") or "index.html"
    output = (ROOT / name).resolve()
    if ROOT not in output.parents and output != ROOT:
        raise ValueError("Path escaped repository")
    return output


def main():
    if "--confirm-overwrite" not in sys.argv[1:]:
        print(
            "This recovery downloads the deployed site and overwrites matching repository files.\n"
            "Back up your working tree, then re-run with --confirm-overwrite.",
            file=sys.stderr,
        )
        return 2

    queue = [BASE + path for path in (
        "/",
        "/index.html",
        "/sw.js",
        "/manifest.webmanifest",
        "/otlaaly-icon.svg",
        "/otlaaly-maskable-icon.svg",
        "/icon-192.png",
        "/icon-512.png",
        "/apple-touch-icon.png",
        "/privacy.html",
        "/terms.html",
        "/RIM-PRODUCT-DICTIONARY.md",
        "/data/nouakchott-map-v2.geojson.gz",
    )]
    seen = set()
    downloaded = 0
    failures = []

    while queue and downloaded < 500:
        url = queue.pop(0)
        if url in seen:
            continue
        seen.add(url)
        try:
            content, mime = get(url)
            path = target(url)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
            downloaded += 1
        except Exception as error:
            failures.append(f"{url}: {error}")
            continue

        # HTML, CSS, and the service-worker manifest describe the static asset graph.
        text = content.decode("utf-8", "ignore") if (
            "text/css" in mime
            or path.suffix.lower() in (".css", ".html")
            or path.name in ("index.html", "sw.js")
        ) else ""
        if text:
            refs = re.findall(r"""(?:src|href)\s*=\s*["']([^"']+)["']""", text, re.I)
            if path.suffix.lower() == ".css":
                refs += re.findall(r"""url\(\s*["']?([^)'" ]+)""", text, re.I)
            if path.name == "sw.js":
                refs += re.findall(r"""['"](/[^'"]+)['"]""", text)
            for reference in refs:
                resolved = local(reference, url)
                if resolved and resolved not in seen:
                    queue.append(resolved)
        time.sleep(0.01)

    if not (ROOT / "index.html").exists() or not (ROOT / "sw.js").exists():
        print("Recovery failed: production page or service worker missing.", file=sys.stderr)
        return 1

    print(f"Downloaded {downloaded} public files from {BASE}.")
    print("No release version or cache version was rewritten.")
    if failures:
        print("Optional assets unavailable:")
        for failure in failures[:20]:
            print(" - " + failure)
    if queue:
        print(f"Stopped with {len(queue)} remaining URLs at the safety limit.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
