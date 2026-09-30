#!/usr/bin/env bash
#./wikis/personal_life_management/etc/run_agent.sh raw/personal_life_management/20260924174500.note.md
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"

NOTE_FILE_PATH="${1:?usage: run_agent.sh <note_file_path> [result_filepath_block]}"
RESULT_FILEPATH_BLOCK="${2:-wikis/personal_life_management}"
TEMPLATE="$SCRIPT_DIR/agent_instruction.j2"

INSTRUCTION="$(
  note_file_path="$NOTE_FILE_PATH" \
  result_filepath_block="$RESULT_FILEPATH_BLOCK" \
  j2 -e note_file_path -e result_filepath_block "$TEMPLATE"
)"

exec opencode run --dir "$ROOT" --auto "$INSTRUCTION"
