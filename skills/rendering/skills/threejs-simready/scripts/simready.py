#!/usr/bin/env python3
"""Search, plan and fetch one pinned NVIDIA SimReady package. Python 3.10+, stdlib."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from hashlib import sha1, sha256
from http.client import HTTPException
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile
from time import sleep
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import urlopen

REV = "c87614185fef57102b9c9dc1d44b5fa7a2a5d844"
HUB = "https://huggingface.co/datasets/nvidia/simready-assets"
TREE = f"https://huggingface.co/api/datasets/nvidia/simready-assets/tree/{REV}"
CATALOG_HASH = "41e7d8cd1ae8e7d5474f9570763dc468308aa18dfd0edb0d24c5825c6f99c425"
LICENSE_HASH = "9ba9550ad48438d0836ddab3da480b3b69ffa0aac7b7878b5a0039e7ab429411"
LICENSE = ".metadata/LICENSE.txt"
PACKAGE = "com.nvidia.simready.packaging.json"
BOM = ".metadata/com.nvidia.simready.packaging.bom.json"
ROOTS = ".metadata/com.nvidia.simready.root_usds.json"


def require(ok, message):
    if not ok:
        raise ValueError(message)


@contextmanager
def atomic(path):
    """Leave the previous file intact if download or validation fails."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            yield f
            f.close()
            tmp.replace(path)
        finally:
            f.close()
            tmp.unlink(missing_ok=True)


def request(url, consume):
    for attempt in range(3):
        try:
            with urlopen(url, timeout=60) as stream:
                return consume(stream)
        except (OSError, HTTPException) as exc:
            if attempt == 2 or (isinstance(exc, HTTPError) and exc.code not in
                                {408, 429, 500, 502, 503, 504}):
                raise
            sleep(2 ** attempt)


def tree(package=""):
    # Only the package tree is recursive. Never scan the whole repository.
    base = TREE + ("/" + package if package else "")
    url = base + ("?recursive=true" if package else "")
    seen = set()
    while url:
        require(url not in seen and url.split("?")[0] == base, "Invalid tree pagination")
        seen.add(url)
        rows, links = request(url, lambda s: (json.load(s), s.headers.get("Link", "")))
        yield from rows
        link = re.search(r'<([^>]+)>;\s*rel="next"', links)
        url = link[1] if link else None


def catalog(cache, offline):
    path = cache / "index.txt"
    if path.is_file() and sha256(path.read_bytes()).hexdigest() == CATALOG_HASH:
        return path.read_text().splitlines()
    require(not offline, "Missing or invalid catalog. Run search online first.")
    ids = sorted(row["path"] for row in tree() if row["type"] == "directory")
    data = ("\n".join(ids) + "\n").encode()
    require(sha256(data).hexdigest() == CATALOG_HASH, "Incomplete or unexpected catalog")
    with atomic(path) as f:
        f.write(data)
    return ids


def search(ids, query):
    # Match descriptive words in any order, including inside camelCase IDs.
    terms = set(re.findall("[a-z0-9]+", query.lower()))
    terms -= set("a an the for please find show me with of in".split())
    require(terms, "Specify descriptive keywords")
    return [key for key in ids if all(term in key.lower() for term in terms)]


def package_files(cache, package, offline):
    path = cache / f"{package}.tree.json"
    if path.is_file():
        rows = json.loads(path.read_bytes())
    else:
        require(not offline, "Missing file list. Run plan online first.")
        rows = list(tree(package))
        with atomic(path) as f:
            f.write(json.dumps(rows).encode())
    files = {}
    for row in rows:
        if row["type"] != "file":
            continue
        key = row["path"]
        require(key.startswith(package + "/"), "Unexpected package path")
        name = key[len(package) + 1:]
        parts = name.split("/")
        require(not {"", ".", ".."}.intersection(parts) and "\\" not in name
                and ":" not in name and "\0" not in name, f"Unsafe path {key}")
        if "source_assets" in parts or not (name == PACKAGE or
                parts[0] in {".metadata", "simready_usd"}):
            continue
        require(name not in files and isinstance(row["size"], int)
                and row["size"] >= 0, f"Invalid entry {key}")
        if "lfs" in row:
            digest = {"sha256": row["lfs"]["oid"]}
        else:
            digest = {"git_blob_sha1": row["oid"]}
        files[name] = {"size": row["size"], **digest}
    require({LICENSE, PACKAGE, BOM, ROOTS} <= files.keys(), "Missing package metadata")
    return files


def verify(src, info, out=None):
    size = info["size"]
    git = sha1(f"blob {size}\0".encode(), usedforsecurity=False)
    sha = sha256()
    consumed = 0
    while block := src.read(1024 * 1024):
        consumed += len(block)
        if consumed > size:
            return False
        git.update(block)
        sha.update(block)
        if out is not None:
            out.write(block)
    return (consumed == size and
            ("git_blob_sha1" not in info or git.hexdigest() == info["git_blob_sha1"]) and
            ("sha256" not in info or sha.hexdigest() == info["sha256"]))


def cached(path, info):
    if not path.is_file() or path.stat().st_size != info["size"]:
        return False
    with path.open("rb") as stream:
        return verify(stream, info)


def ensure(folder, name, info, offline):
    path = folder / name
    require(path.resolve() == path.absolute(), f"Refusing symlink path {path}")
    if cached(path, info):
        return 0
    require(not offline, f"Missing or invalid cached file {path}")

    def save(stream):
        with atomic(path) as f:
            if not verify(stream, info, f):
                raise OSError(f"Size or checksum mismatch for {name}")

    request(f"{HUB}/resolve/{REV}/{folder.name}/{quote(name)}", save)
    return info["size"]


def manifest(folder, files):
    package = json.loads((folder / PACKAGE).read_bytes())
    require(package["license"] == "CC-BY-4.0" and
            sha256((folder / LICENSE).read_bytes()).hexdigest() == LICENSE_HASH,
            "Review license before using this package")
    require(f".{folder.name}." in package["package_id"], "Package ID mismatch")
    metadata = {".metadata/" + row["name"]: row["hash"]["sha256"]
                for row in package["metadata"]}
    # Older packages declare only their bill of materials. The sidecar root
    # list must still match the pinned tree and reference only verified files.
    require(BOM in metadata and ROOTS in files and cached(folder / ROOTS, files[ROOTS]),
            "Missing or unverified root list or bill of materials")
    for name, expected in metadata.items():
        require(name in files and sha256((folder / name).read_bytes()).hexdigest()
                == expected, f"Metadata mismatch for {name}")
    usd = {name for name in files if name.startswith("simready_usd/")}
    checked = set()
    for item in json.loads((folder / BOM).read_bytes())["items"]:
        name = item["relative_path"]
        if not name.startswith("simready_usd/") or "source_assets" in name.split("/"):
            continue
        expected = item["hash"]["sha256"]
        require(name in usd and name not in checked and files[name]["size"] == item["size"]
                and files[name].get("sha256", expected) == expected,
                f"Bill of materials mismatch for {name}")
        files[name]["sha256"] = expected
        checked.add(name)
    roots = json.loads((folder / ROOTS).read_bytes())["entries"]
    require(checked == usd and roots and set(roots) <= usd, "Incomplete USD package")
    return package["package_id"], roots


def prepare(cache, args):
    key = args.package
    folder = cache / key
    files = package_files(cache, key, args.offline)
    usd = [name for name in files if name.startswith("simready_usd/")]
    meta = [name for name in files if name not in usd]

    def load(name):
        return ensure(folder, name, files[name], args.offline)

    with ThreadPoolExecutor(max_workers=4) as pool:
        metadata_bytes = sum(pool.map(load, meta))
        package_id, roots = manifest(folder, files)
        pending = [name for name in usd if not cached(folder / name, files[name])]
        downloaded = 0
        if args.action == "fetch":
            downloaded = sum(pool.map(load, pending))

    provenance = {
        "asset": key, "package_id": package_id, "revision": REV,
        "source": f"{HUB}/tree/{REV}/{key}", "root_usds": roots,
        "creator": "NVIDIA", "license": "CC-BY-4.0", "license_file": LICENSE,
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "changes": "Original package subset. Excluded source_assets. Record subsequent edits.",
        "files": files,
    }
    if args.action == "fetch":
        with atomic(folder / "provenance.json") as out:
            out.write((json.dumps(provenance, indent=2) + "\n").encode())
    return {
        "package_dir": str(folder), "metadata_downloaded_bytes": metadata_bytes,
        "usd_downloaded_bytes": downloaded,
        "usd_remaining_bytes": 0 if args.action == "fetch" else
            sum(files[name]["size"] for name in pending),
        "usd_cache_hits": len(usd) - len(pending),
        "usd_files": len(usd), "usd_bytes": sum(files[name]["size"] for name in usd),
        "total_bytes": sum(row["size"] for row in files.values()), **provenance,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(".simready-cache"))
    parser.add_argument("--offline", action="store_true", help="Require cached inputs")
    sub = parser.add_subparsers(dest="action", required=True)
    find = sub.add_parser("search", help="Match keywords in package names")
    find.add_argument("query", nargs="+")
    find.add_argument("--limit", type=int, default=20)
    sub.add_parser("plan", help="Download metadata only and list required files").add_argument("package")
    sub.add_parser("fetch", help="Verify and cache one USD package").add_argument("package")
    args = parser.parse_args()
    cache = args.cache.expanduser().resolve() / REV
    try:
        ids = catalog(cache, args.offline)
        if args.action == "search":
            require(args.limit > 0, "Limit must be positive")
            matches = search(ids, " ".join(args.query))
            result = {"revision": REV, "catalog_size": len(ids),
                      "matches": len(matches), "results": matches[:args.limit]}
        else:
            require(args.package in ids, "Expected an exact ID from search")
            result = prepare(cache, args)
        print(json.dumps(result, indent=2))
    except (OSError, HTTPException, ValueError, KeyError, TypeError) as error:
        sys.exit(f"simready: {error}")


if __name__ == "__main__":
    main()
