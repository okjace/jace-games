#!/usr/bin/env bash
# Asks for the Cloudflare R2 API token's keys and adds them to the jace-games project on Vercel
# (Production). Nothing you type is shown or saved anywhere else.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/node/bin:$PATH"

command -v vercel >/dev/null || { echo "The Vercel CLI isn't installed."; exit 1; }

add() {
  local name=$1 value=$2
  # Replace an old value if there is one.
  vercel env rm "$name" production --yes >/dev/null 2>&1 || true
  printf '%s' "$value" | vercel env add "$name" production >/dev/null 2>&1 && echo "✓ $name added" || { echo "✗ Couldn't add $name"; exit 1; }
}

echo "Paste the values from Cloudflare (R2 → Manage API tokens). Typing is hidden."
read -rsp "Access Key ID: " key_id; echo
read -rsp "Secret Access Key: " secret; echo
[[ -n "$key_id" && -n "$secret" ]] || { echo "Both values are needed."; exit 1; }

add R2_ACCESS_KEY_ID "$key_id"
add R2_SECRET_ACCESS_KEY "$secret"
unset key_id secret

read -rp "Redeploy the site now so it uses them? [Y/n] " yn
if [[ ! "$yn" =~ ^[Nn] ]]; then
  vercel --prod --yes 2>&1 | grep -E "Production:|Aliased|Error" || true
fi
echo "Done."
