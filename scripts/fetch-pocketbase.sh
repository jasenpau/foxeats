#!/usr/bin/env bash
# Download the pinned PocketBase release binary and verify its checksum.
#
# Usage: scripts/fetch-pocketbase.sh [amd64|arm64] [dest_dir]
#   arch      defaults to the current machine (x86_64 -> amd64, aarch64 -> arm64)
#   dest_dir  defaults to pocketbase/ in the repo root
#
# The version is pinned in pocketbase/VERSION so dev and the Pi run the same release.

set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
version_file="$repo_root/pocketbase/VERSION"

if [[ ! -f "$version_file" ]]; then
  echo "error: $version_file not found" >&2
  exit 1
fi
version="$(tr -d '[:space:]' < "$version_file")"
version="${version#v}"

arch="${1:-}"
if [[ -z "$arch" ]]; then
  case "$(uname -m)" in
    x86_64) arch=amd64 ;;
    aarch64 | arm64) arch=arm64 ;;
    *) echo "error: unsupported machine $(uname -m); pass amd64 or arm64" >&2; exit 1 ;;
  esac
fi
if [[ "$arch" != amd64 && "$arch" != arm64 ]]; then
  echo "error: arch must be amd64 or arm64, got '$arch'" >&2
  exit 1
fi

dest="${2:-$repo_root/pocketbase}"

for cmd in curl unzip sha256sum python3; do
  command -v "$cmd" > /dev/null || { echo "error: $cmd is required" >&2; exit 1; }
done

# PocketBase moved off GitHub (archived Oct 2026) to the author's BugStage forge at
# https://ganigeorgiev.com/pocketbase/pocketbase. The forge is itself a PocketBase app:
# releases are records in the `releases` collection and assets are files on the record.
host="https://ganigeorgiev.com"
zip_name="pocketbase_${version}_linux_${arch}.zip"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "Looking up PocketBase v${version}..."
curl -fsSG -o "$tmp/release.json" "$host/api/collections/releases/records" \
  --data-urlencode "filter=tag='v${version}' && draft=false && channel.repository.name='pocketbase' && channel.repository.project.name='pocketbase'" \
  --data-urlencode "fields=id,tag,files"
release_id="$(python3 -I -c '
import json, sys
items = json.load(open(sys.argv[1]))["items"]
if len(items) != 1:
    sys.exit(f"error: expected 1 release for v{sys.argv[2]}, found {len(items)}")
if sys.argv[3] not in items[0]["files"] or "checksums.txt" not in items[0]["files"]:
    sys.exit(f"error: release v{sys.argv[2]} has no {sys.argv[3]} or checksums.txt")
print(items[0]["id"])
' "$tmp/release.json" "$version" "$zip_name")"
base_url="$host/api/files/releases/$release_id"

echo "Downloading PocketBase v${version} (linux_${arch})..."
curl -fsSL -o "$tmp/$zip_name" "$base_url/$zip_name"
curl -fsSL -o "$tmp/checksums.txt" "$base_url/checksums.txt"

echo "Verifying checksum..."
if ! grep -E "[[:space:]]\*?${zip_name}\$" "$tmp/checksums.txt" > "$tmp/expected.txt"; then
  echo "error: no checksum for $zip_name in checksums.txt" >&2
  exit 1
fi
(cd "$tmp" && sha256sum --check --quiet expected.txt)

mkdir -p "$dest"
unzip -o -q "$tmp/$zip_name" pocketbase -d "$dest"
chmod +x "$dest/pocketbase"

echo "Installed $dest/pocketbase (v${version}, linux_${arch})"
