#!/usr/bin/env bash
# Lee Ágora en producción, sin escribir. Uso: leer.sh clave=valor ... (ver SKILL.md)
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"
repo="$(dirname "$(git -C "$aqui" rev-parse --path-format=absolute --git-common-dir)")"
# railway está vinculado a la Academia desde su carpeta, al lado de la de Work.
cd "${ACADEMY_DIR:-$repo/../academy}"
filtros="$(printf '%s\n' "$@" | base64 | tr -d '\n')"
{ printf "<?php \$F = '%s';\n" "$filtros"; tail -n +2 "$aqui/leer.php"; } \
    | timeout 60 railway ssh --service learnation -- php 2>&1 \
    | grep -v -e '^Using SSH key' -e 'Config as Code' -e 'railway config migrate' -e '^  Existing files keep' || true
