#!/usr/bin/env bash
# PostToolUse hook: tras crear/editar un archivo
#   1. Prettier (formato + quita espacios al final de línea)
#   2. Elimina las líneas en blanco para dejar el código compacto
#   3. ESLint --fix (recomendaciones del linter)
set -uo pipefail
project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
file=$(jq -r '.tool_input.file_path // empty')
[[ -z "$file" || ! -f "$file" ]] && exit 0
[[ "$file" != "$project_dir"/* ]] && exit 0
case "$file" in
  */node_modules/*|*/.next/*|*/.git/*) exit 0 ;;
esac
cd "$project_dir" || exit 0
npx --no-install prettier --write --ignore-unknown --log-level warn "$file" >/dev/null 2>&1
case "$file" in
  *.js|*.jsx|*.ts|*.tsx|*.mjs|*.cjs)
    # La regla respeta el contenido de template literals (no rompe strings multilínea).
    if ! output=$(npx --no-install eslint --fix \
      --rule '{"no-multiple-empty-lines": ["error", {"max": 0, "maxBOF": 0, "maxEOF": 0}]}' \
      "$file" 2>&1); then
      echo "ESLint encontró errores en $file:" >&2
      echo "$output" >&2
      exit 2
    fi
    ;;
  *.css|*.scss|*.json|*.jsonc|*.yml|*.yaml|*.html|*.sh)
    # Sin ESLint: quita líneas vacías o con solo espacios y espacios finales.
    perl -i -ne 's/[ \t]+$//; print unless /^\s*$/' "$file"
    ;;
esac
exit 0
