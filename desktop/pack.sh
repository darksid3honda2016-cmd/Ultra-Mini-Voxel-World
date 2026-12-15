#!/bin/sh
# Packages the PC copy as a Windows app (a folder with "Ultra Mini Voxel World.exe") using Electron.
# Needs Node and npm. Run from anywhere: sh desktop/pack.sh
set -e
cd "$(dirname "$0")/.."
sh build.sh
W=desktop/.work; rm -rf "$W"; mkdir -p "$W/app/game"
cp desktop/main.js desktop/preload.js desktop/package.json "$W/app/"
(cd "$W" && echo '{"name":"umv-pack","private":true}' > package.json && npm install --no-audit --no-fund three@0.128.0 @electron/packager >/dev/null)
cp "$W/node_modules/three/build/three.min.js" "$W/app/game/"
# the game page loads three.js from the copy beside it, so the exe works offline
sed 's#<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>#<script src="three.min.js"></script>#' pc/index.html > "$W/app/game/index.html"
cp -r pc/textures pc/models "$W/app/game/"   # HD texture packs and models, read through app://game/
(cd "$W" && npx @electron/packager app "Ultra Mini Voxel World" --platform=win32 --arch=x64 --electron-version=33.2.1 --out=../dist --overwrite --asar)
mkdir -p "desktop/dist/Ultra Mini Voxel World-win32-x64/structures" && cp pc/structures/* "desktop/dist/Ultra Mini Voxel World-win32-x64/structures/"
echo "Done: desktop/dist/Ultra Mini Voxel World-win32-x64"
