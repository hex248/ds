#!/usr/bin/env bash
# downloads the third-party models the wraith is built from into
# scripts/model/vendor (gitignored) and prints the .blend's path.
#
# blender's human base meshes bundle, cc0:
# https://www.blender.org/download/demo/asset-bundles/human-base-meshes/
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
vendor="$here/vendor"
url="https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip"
sha256="811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515"
blend="$vendor/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend"

if [ ! -f "$blend" ]; then
  mkdir -p "$vendor"
  zip="$vendor/human-base-meshes.zip"
  curl -sSLf -o "$zip" "$url"
  echo "$sha256  $zip" | sha256sum -c --quiet
  unzip -q -o "$zip" -d "$vendor"
  rm "$zip"
fi

echo "$blend"
