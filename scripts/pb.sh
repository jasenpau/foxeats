#!/usr/bin/env bash
# Run the local PocketBase binary with the repo's data, migrations and hooks dirs.
#
# Usage: scripts/pb.sh <command> [args...]
#   e.g. scripts/pb.sh serve --http 127.0.0.1:8090
#        scripts/pb.sh migrate up
#        scripts/pb.sh superuser upsert <email> <password>

set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pb_dir="$repo_root/pocketbase"
bin="$pb_dir/pocketbase"

if [[ ! -x "$bin" ]]; then
  echo "error: $bin not found; run: npm run pb:fetch" >&2
  exit 1
fi

# A running server caches settings and collections in memory, so changes made by
# a separate `migrate` process would be invisible to it (and could be overwritten).
if [[ "${1:-}" == migrate ]] && curl -fs -o /dev/null --max-time 1 http://127.0.0.1:8090/api/health; then
  echo "error: PocketBase is running on 127.0.0.1:8090; stop it first (pending migrations also run automatically on serve)" >&2
  exit 1
fi

exec "$bin" "$@" \
  --dir "$pb_dir/pb_data" \
  --migrationsDir "$pb_dir/pb_migrations" \
  --hooksDir "$pb_dir/pb_hooks"
