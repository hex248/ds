#!/usr/bin/env bash
# builds sweet slasher for the 3ds xl and the site (see games/shared/cart.sh),
# after generating its art, sounds and music into gen/.
set -euo pipefail

cd "$(dirname "$0")"
bun tools/assets.ts
bun tools/sounds.ts
bun tools/music.ts

source ../shared/cart.sh
cart_build sweet-slasher
