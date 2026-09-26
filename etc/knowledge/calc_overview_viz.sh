#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

for wiki in "$REPO_ROOT"/wikis/*/; do
    generator="$wiki/generated_docs/overview-viz/generate_graph.py"
    if [[ -f "$generator" ]]; then
        echo "==> $(basename "$wiki")"
        python3 "$generator"
    fi
done
