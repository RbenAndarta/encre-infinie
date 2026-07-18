#!/usr/bin/env python3
"""Collect official Procreate Handbook UI images referenced by local research notes."""

from __future__ import annotations

import csv
import hashlib
import html
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs" / "procreate-handbook"
OUT = DOCS / "photos"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36"
URL_RE = re.compile(r"https://help\.procreate\.com/procreate/handbook/[A-Za-z0-9_./-]+")
IMG_RE = re.compile(r"(?:src|srcset)=\"([^\"]+)\"", re.I)
CONTENT_HOSTS = ("cdn.sanity.io/images/", "assets.procreate.art/handbook/")


def slug(value: str) -> str:
    value = urllib.parse.unquote(value).strip().lower()
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value or "overview"


def get(url: str, attempts: int = 3) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    error: Exception | None = None
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(req, timeout=45) as response:
                return response.read()
        except Exception as exc:  # retry transient CDN failures
            error = exc
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"download failed: {url}: {error}")


def page_images(page_html: str) -> list[str]:
    found: list[str] = []
    for raw in IMG_RE.findall(page_html):
        for candidate in html.unescape(raw).split(","):
            url = candidate.strip().split(" ")[0]
            if any(host in url for host in CONTENT_HOSTS):
                if "cdn.sanity.io/images/" in url:
                    url = url.split("?", 1)[0]  # retain original full resolution
                if url not in found:
                    found.append(url)
    return found


def extension(url: str, content_type: str = "") -> str:
    suffix = Path(urllib.parse.urlparse(url).path).suffix.lower()
    if suffix in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
        return ".jpg" if suffix == ".jpeg" else suffix
    return ".png" if "png" in content_type else ".jpg"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    pages: list[tuple[str, str]] = []
    for note in sorted(DOCS.glob("*.md")):
        text = note.read_text(encoding="utf-8")
        seen: set[str] = set()
        for match in URL_RE.findall(text):
            url = match.rstrip("/).,`")
            if url not in seen:
                pages.append((note.stem, url))
                seen.add(url)

    records: list[dict[str, object]] = []
    failures: list[dict[str, str]] = []
    hashes: dict[str, str] = {}
    for page_no, (section, page_url) in enumerate(pages, 1):
        page_name = slug(urllib.parse.urlparse(page_url).path.rstrip("/").split("/")[-1])
        page_dir = OUT / slug(section) / page_name
        page_dir.mkdir(parents=True, exist_ok=True)
        try:
            body = get(page_url).decode("utf-8", errors="replace")
            urls = page_images(body)
        except Exception as exc:
            failures.append({"page_url": page_url, "error": str(exc)})
            continue

        local_rows: list[dict[str, object]] = []
        for image_no, image_url in enumerate(urls, 1):
            try:
                data = get(image_url)
                digest = hashlib.sha256(data).hexdigest()
                ext = extension(image_url)
                filename = f"{image_no:02d}-{page_name}{ext}"
                target = page_dir / filename
                duplicate_of = hashes.get(digest, "")
                if not target.exists():
                    target.write_bytes(data)
                hashes.setdefault(digest, str(target.relative_to(OUT)))
                row = {
                    "section": section,
                    "feature": page_name,
                    "page_url": page_url,
                    "image_url": image_url,
                    "file": str(target.relative_to(OUT)),
                    "bytes": len(data),
                    "sha256": digest,
                    "duplicate_of": duplicate_of,
                }
                records.append(row)
                local_rows.append(row)
            except Exception as exc:
                failures.append({"page_url": page_url, "image_url": image_url, "error": str(exc)})

        lines = [
            f"# {page_name}", "", f"Source : {page_url}", "",
            f"Visuels officiels collectés : {len(local_rows)}.", "",
            "Ces fichiers servent de références d’interface pour l’implémentation locale. "
            "Droits et marques restent la propriété de Savage Interactive / Procreate.", "",
            "| Fichier | Source originale |", "|---|---|",
        ]
        lines += [f"| [{Path(str(r['file'])).name}]({Path(str(r['file'])).name}) | {r['image_url']} |" for r in local_rows]
        (page_dir / "README.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"[{page_no}/{len(pages)}] {section}/{page_name}: {len(local_rows)} images", flush=True)
        time.sleep(0.15)

    fields = ["section", "feature", "page_url", "image_url", "file", "bytes", "sha256", "duplicate_of"]
    with (OUT / "manifest.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(records)
    (OUT / "manifest.json").write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (OUT / "failures.json").write_text(json.dumps(failures, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    section_counts: dict[str, int] = {}
    for row in records:
        section_counts[str(row["section"])] = section_counts.get(str(row["section"]), 0) + 1
    index = [
        "# Photothèque — Procreate Handbook", "",
        f"Première vague : **{len(records)} fichiers**, **{len(hashes)} contenus uniques**, **{len(pages)} pages analysées**.", "",
        "Sources : pages publiques du [Procreate Handbook](https://help.procreate.com/procreate/handbook/), version courante au moment de la collecte.", "",
        "| Section locale | Fichiers |", "|---|---:|",
    ]
    index += [f"| [{name}]({slug(name)}/) | {count} |" for name, count in sorted(section_counts.items())]
    index += ["", "Voir `manifest.csv` ou `manifest.json` pour la provenance exacte de chaque fichier.", ""]
    (OUT / "README.md").write_text("\n".join(index), encoding="utf-8")
    print(json.dumps({"pages": len(pages), "files": len(records), "unique": len(hashes), "failures": len(failures)}))


if __name__ == "__main__":
    main()
