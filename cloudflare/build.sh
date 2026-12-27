#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/cloudflare/dist"
OTA_STAGE="$ROOT/web/.ota-build"
SITE_URL="${OTA_SITE_URL:-https://smltown.pages.dev}"

# Unique monotonic OTA version string combining package.json version + UTC timestamp
BASE_VER="$(node -p "require('$ROOT/web/package.json').version")"
OTA_VER="${OTA_VERSION:-${BASE_VER}.$(date -u +%Y%m%d%H%M%S)}"

echo "1) Building web bundle (relative API URLs) for Cloudflare Pages..."
(cd "$ROOT/web" && npm run build)

rm -rf "$DIST"
cp -r "$ROOT/web/dist" "$DIST"

echo "2) Building native OTA bundle (API=$SITE_URL, version=$OTA_VER)..."
rm -rf "$OTA_STAGE"
(cd "$ROOT/web" && VITE_API_BASE_URL="$SITE_URL" npx vite build --outDir "$OTA_STAGE")

mkdir -p "$DIST/ota"
ZIP_NAME="bundle-${OTA_VER}.zip"
python3 - <<PY
import hashlib, json, os, zipfile

src_dir = "$OTA_STAGE"
zip_path = os.path.join("$DIST/ota", "$ZIP_NAME")
with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, _, files in os.walk(src_dir):
        for fname in sorted(files):
            full = os.path.join(root, fname)
            rel = os.path.relpath(full, src_dir)
            zf.write(full, rel)

h = hashlib.sha256()
with open(zip_path, "rb") as f:
    for chunk in iter(lambda: f.read(65536), b""):
        h.update(chunk)
sha256 = h.hexdigest()

manifest = {
    "version": "$OTA_VER",
    "url": "$SITE_URL/ota/$ZIP_NAME",
    "checksum": sha256,
    "builtAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
}
with open(os.path.join("$DIST/ota", "latest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")

print(f"OTA ready: {zip_path} ({os.path.getsize(zip_path)} bytes, sha256={sha256[:12]}...)")
PY

rm -rf "$OTA_STAGE"
echo "Built static + OTA bundle at $DIST"
