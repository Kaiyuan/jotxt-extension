#!/usr/bin/env bash
#
# Build a clean Chrome Web Store package and, optionally, a signed CRX for
# "Verified CRX Uploads". The private key never leaves this machine and must
# never be committed. Read README.md → "Optional: Verified CRX Uploads" first.
#
# Usage:
#   tools/sign-extension.sh --init-key    generate the key pair once (private + public)
#   tools/sign-extension.sh --public-key  rewrite dist/jotxt-extension-public.pem
#   tools/sign-extension.sh --zip-only    build dist/jotxt-extension-<version>.zip
#   tools/sign-extension.sh               build the ZIP and a signed CRX
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEY_DIR="$ROOT/keys"
KEY="${JOTXT_SIGNING_KEY:-$KEY_DIR/jotxt-extension.pem}"
DIST="$ROOT/dist"
STAGE="$DIST/package"
CHROME_BIN="${CHROME_BIN:-}"

usage() {
  cat <<'EOF'
Build a clean Chrome Web Store package and, optionally, a signed CRX for
"Verified CRX Uploads". The private key never leaves this machine and must
never be committed. Read README.md → "Optional: Verified CRX Uploads" first.

Usage:
  tools/sign-extension.sh --init-key    generate the key pair once (private + public)
  tools/sign-extension.sh --public-key  rewrite dist/jotxt-extension-public.pem
  tools/sign-extension.sh --zip-only    build dist/jotxt-extension-<version>.zip
  tools/sign-extension.sh               build the ZIP and a signed CRX
EOF
}

write_public_key() {
  if ! command -v openssl >/dev/null 2>&1; then
    echo "openssl is required to extract the public key." >&2
    return 1
  fi
  mkdir -p "$DIST"
  PUBLIC_KEY="$DIST/jotxt-extension-public.pem"
  openssl rsa -in "$KEY" -pubout -out "$PUBLIC_KEY" 2>/dev/null
  echo "Public key: $PUBLIC_KEY"
}

detect_chrome() {
  if [[ -n "$CHROME_BIN" ]]; then
    printf '%s' "$CHROME_BIN"
    return 0
  fi
  local candidate
  for candidate in google-chrome google-chrome-stable chromium chromium-browser; do
    if command -v "$candidate" >/dev/null 2>&1; then
      command -v "$candidate"
      return 0
    fi
  done
  for candidate in \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Chromium.app/Contents/MacOS/Chromium"; do
    if [[ -x "$candidate" ]]; then
      printf '%s' "$candidate"
      return 0
    fi
  done
  return 1
}

stage_package() {
  rm -rf "$STAGE"
  mkdir -p "$STAGE/icons"
  cp "$ROOT/manifest.json" \
     "$ROOT/background.js" \
     "$ROOT/common.js" \
     "$ROOT/i18n.js" \
     "$ROOT/popup.html" "$ROOT/popup.css" "$ROOT/popup.js" \
     "$ROOT/options.html" "$ROOT/options.css" "$ROOT/options.js" \
     "$ROOT/LICENSE" "$ROOT/NOTICE" \
     "$STAGE/"
  cp "$ROOT"/icons/* "$STAGE/icons/"
}

zip_package() {
  local output="$1"
  rm -f "$output"
  if command -v zip >/dev/null 2>&1; then
    (cd "$STAGE" && zip -qr "$output" .)
  elif command -v python3 >/dev/null 2>&1; then
    python3 - "$STAGE" "$output" <<'PY'
import os, sys, zipfile
stage, output = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
    for base, _dirs, files in os.walk(stage):
        for name in files:
            path = os.path.join(base, name)
            archive.write(path, os.path.relpath(path, stage))
PY
  else
    echo "zip or python3 is required to build the package." >&2
    exit 1
  fi
}

case "${1:-}" in
  -h|--help)
    usage
    exit 0
    ;;
  --init-key)
    mkdir -p "$KEY_DIR"
    chmod 700 "$KEY_DIR"
    if [[ -e "$KEY" ]]; then
      echo "Refusing to overwrite the existing key: $KEY" >&2
      echo "Move it aside first if you really want a new signing key." >&2
      exit 1
    fi
    command -v openssl >/dev/null 2>&1 || {
      echo "openssl is required to create the signing key." >&2
      exit 1
    }
    openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$KEY"
    chmod 600 "$KEY"
    echo "Created private key: $KEY"
    write_public_key
    echo "Back the private key up somewhere safe. Losing it requires Chrome Web"
    echo "Store support and can take up to a week to recover."
    exit 0
    ;;
  --public-key)
    if [[ ! -f "$KEY" ]]; then
      echo "No signing key found at: $KEY" >&2
      echo "Create one once with: tools/sign-extension.sh --init-key" >&2
      exit 1
    fi
    write_public_key
    echo
    cat "$DIST/jotxt-extension-public.pem"
    exit 0
    ;;
  --zip-only) ZIP_ONLY=1 ;;
  "") ZIP_ONLY=0 ;;
  *)
    echo "Unknown option: $1" >&2
    usage >&2
    exit 1
    ;;
esac

stage_package

VERSION="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/manifest.json" | head -1)"
ZIP="$DIST/jotxt-extension-${VERSION:-dev}.zip"
zip_package "$ZIP"
echo "Clean package:  $ZIP"

if [[ "$ZIP_ONLY" == "1" ]]; then
  exit 0
fi

if [[ ! -f "$KEY" ]]; then
  cat >&2 <<EOF

No signing key found at:
  $KEY

Create one once, then keep it private:
  tools/sign-extension.sh --init-key

You can also point at an existing key:
  JOTXT_SIGNING_KEY=/secure/path/privatekey.pem tools/sign-extension.sh
EOF
  exit 1
fi

if ! CHROME="$(detect_chrome)"; then
  cat >&2 <<EOF

Chrome or Chromium was not found. Signing uses the browser's packer.
Set the executable explicitly, for example:
  CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" tools/sign-extension.sh
EOF
  exit 1
fi

if ! command -v openssl >/dev/null 2>&1; then
  echo "openssl is required to extract the public key." >&2
  exit 1
fi
write_public_key

PACKED="$DIST/package.crx"
rm -f "$PACKED"
"$CHROME" --pack-extension="$STAGE" --pack-extension-key="$KEY" >/dev/null 2>&1 || true
if [[ ! -f "$PACKED" ]]; then
  echo "Chrome did not produce a CRX file. Run it once with a visible window" >&2
  echo "or check CHROME_BIN, then try again." >&2
  exit 1
fi

OUTPUT="$DIST/jotxt-extension-${VERSION:-dev}.crx"
mv "$PACKED" "$OUTPUT"

cat <<EOF
Signed package: $OUTPUT
Public key:     $PUBLIC_KEY

Next steps:
  1. Chrome Web Store → Package → Verified CRX Uploads → Opt In.
  2. Paste the contents of the public key file.
  3. Upload $OUTPUT with "Upload New Package" from now on.

Keep the private key ($KEY) offline and backed up. Never commit it.
EOF
