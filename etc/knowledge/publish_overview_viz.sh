#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
PUBLIC_ROOT="$(cd "$REPO_ROOT/../llm-wiki-ktb-public/public" && pwd)"

for wiki in "$REPO_ROOT"/wikis/*/; do
    name="$(basename "$wiki")"
    src="$wiki/generated_docs/overview-viz/index.html"
    if [[ -f "$src" ]]; then
        echo "==> $name"
        mkdir -p "$PUBLIC_ROOT/$name"
        cp "$src" "$PUBLIC_ROOT/$name/index.html"
    fi
done
