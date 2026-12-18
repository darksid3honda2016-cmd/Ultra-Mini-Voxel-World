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
  code "$1" | if [ "$1" = phone ]; then mini; else cat; fi
  echo '</script>'
  echo '</body></html>'
}
code() {
  cat core.js keymap.js octree.js world.js wetgl.js engine.js genworker.js weather.js play.js creatures3d.js mobs.js rig.js creatures-extra.js dungeons.js wildlife.js combat.js goatking.js drops.js progress.js discover.js events.js homestead.js towns.js seeds.js texpacks.js sculpt.js beta.js rainfx.js stalker.js pumpkin.js fx.js minimap.js xmas.js crystals.js bees.js $([ "$1" = pc ] && echo structs.js) guide.js music.js goals.js tutorial.js cookpot.js sfxhd.js invui.js mobvoice.js explorer.js gear.js wxhd.js pcplus.js pcworld.js light.js lush.js $([ "$1" = phone ] && echo phone.js) main.js
}
# minify with esbuild (npm) if it can be had; keeps every top-level name, so nothing that looks a name up breaks
mini() {
  t=$(mktemp); cat > "$t"
  if npx --yes esbuild@0.24.2 --minify-whitespace --minify-syntax --log-level=error --charset=utf8 < "$t" > "$t.min" 2>/dev/null && [ -s "$t.min" ]; then cat "$t.min"; else cat "$t"; fi
  rm -f "$t" "$t.min"
}
build phone ../models > "$OUT/index.html"
build pc ../pc/models > "$OUT/pc/index.html"
