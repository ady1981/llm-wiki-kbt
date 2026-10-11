#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

for wiki in "$REPO_ROOT"/wikis/*/; do
    generator="$wiki/generated/overview-viz/generate-graph.mjs"
    if [[ -f "$generator" ]]; then
        echo "==> $(basename "$wiki")"
        node "$generator" && node "$generator" --slim
    fi
done
