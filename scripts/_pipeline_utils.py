"""Shared download, retry, and sources.json registration helpers for BeMereja scripts."""

from __future__ import annotations

import json
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PUBLIC_DATA_DIR = ROOT / "public" / "data" / "clean"
SOURCES_PATH = ROOT / "public" / "sources.json"


def today_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def fetch_bytes(url: str, timeout: int = 45, retries: int = 4) -> bytes:
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "BeMereja/1.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except Exception as err:
            last_err = err
            if attempt < retries:
                time.sleep(3.0 * attempt)
    raise RuntimeError(f"Failed to fetch {url}: {last_err}")


def fetch_json_cached(url: str, cache_path: Path, refresh: bool = False, timeout: int = 45) -> object:
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    if cache_path.exists() and not refresh:
        return json.loads(cache_path.read_text(encoding="utf-8"))
    raw = fetch_bytes(url, timeout=timeout)
    payload = json.loads(raw.decode("utf-8"))
    cache_path.write_bytes(raw)
    return payload


def register_source(entry: dict) -> None:
    if SOURCES_PATH.exists():
        sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    else:
        sources = {"datasets": []}

    others = [d for d in sources.get("datasets", []) if d.get("id") != entry["id"]]
    sources["datasets"] = [*others, entry]
    # Keep deterministic ordering with worldbank-east-africa first if present
    sources["datasets"].sort(key=lambda d: (0 if d.get("id") == "worldbank-east-africa" else 1, d.get("id", "")))
    sources["updated_at"] = today_iso()
    SOURCES_PATH.parent.mkdir(parents=True, exist_ok=True)
    SOURCES_PATH.write_text(json.dumps(sources, indent=2) + "\n", encoding="utf-8")
