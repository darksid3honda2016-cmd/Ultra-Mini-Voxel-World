#!/bin/sh
# Builds the phone copy (dist/index.html) and the PC copy (dist/pc/index.html) from the same source.
cd "$(dirname "$0")/src"
OUT=${1:-..}
mkdir -p "$OUT/pc"
build() {
  cat head.html
  echo '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
  echo "<script>var UMV_EDITION = '$1';</script>"
  # the 3D loader (three.js r128 examples, MIT) and every creature model ride inside the page, so it works however it is opened
  echo '<script>'; cat vendor/GLTFLoader.js vendor/SkeletonUtils.js; echo '</script>'
  echo '<script>window.C3D_GZ=1;window.C3D_DATA={'
  for f in "$2"/*.glb; do printf '"%s":"' "$(basename "$f" .glb)"; gzip -9nc "$f" | base64 -w0; printf '",\n'; done
  echo '};</script>'
  echo '<script>'
  echo '"use strict";'
  cat core.js $([ "$1" = pc ] && echo keymap.js) octree.js world.js wetgl.js engine.js genworker.js weather.js play.js creatures3d.js mobs.js rig.js creatures-extra.js dungeons.js wildlife.js combat.js goatking.js drops.js progress.js discover.js events.js homestead.js towns.js seeds.js texpacks.js sculpt.js beta.js rainfx.js stalker.js pumpkin.js fx.js minimap.js xmas.js crystals.js bees.js $([ "$1" = pc ] && echo structs.js guide.js music.js goals.js tutorial.js) cookpot.js sfxhd.js invui.js mobvoice.js explorer.js $([ "$1" = pc ] && echo gear.js wxhd.js pcplus.js pcworld.js light.js) main.js
  echo '</script>'
  echo '</body></html>'
}
build phone ../models > "$OUT/index.html"
build pc ../pc/models > "$OUT/pc/index.html"
