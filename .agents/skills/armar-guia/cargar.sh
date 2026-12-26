#!/usr/bin/env bash
# Crea una guía archivada en producción desde un JSON. Sin --guardar solo ensaya: hace el insert y lo deshace.
set -euo pipefail
json="$(realpath "$1")"
aqui="$(cd "$(dirname "$0")" && pwd)"
cd "$(dirname "$(git -C "$aqui" rev-parse --path-format=absolute --git-common-dir)")" # donde railway está vinculado
{ printf "GUIA = '%s'\nGUARDAR = %s\n" "$(base64 < "$json" | tr -d '\r\n')" "$([ "${2:-}" = --guardar ] && echo True || echo False)"; cat "$aqui/cargar.py"; } \
    | timeout 90 railway ssh --service "learnation work" -- python - 2>&1 \
    | grep -v -e '^Using SSH key' -e 'Config as Code' -e 'railway config migrate' -e '^  Existing files keep' || true
