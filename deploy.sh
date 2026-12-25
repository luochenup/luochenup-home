#!/usr/bin/env bash
# Keep the platform's Node selection local to this process, including launches from IDEA.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if [[ "$(node -v 2>/dev/null || true)" != v22.* ]]; then
    for bin in /opt/homebrew/opt/node@22/bin /usr/local/opt/node@22/bin \
        "${PNPM_HOME:-$HOME/Library/pnpm}"/nodejs/22.*/bin \
        "$HOME"/.local/share/pnpm/nodejs/22.*/bin "$HOME"/.nvm/versions/node/v22.*/bin; do
        if [[ -x "$bin/node" && "$("$bin/node" -v)" == v22.* ]]; then
            export PATH="$bin:$PATH"
            break
        fi
    done
fi
if [[ "$(node -v 2>/dev/null || true)" != v22.* ]]; then
    echo '[home] 错误：请安装 Node.js 22，并确保发布台可以运行 node。' >&2
    exit 1
fi
exec node scripts/deploy.mjs "$@"
