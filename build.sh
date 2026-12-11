#!/bin/sh
# Builds the phone copy (dist/index.html) and the PC copy (dist/pc/index.html) from the same source.
cd "$(dirname "$0")/src"
OUT=${1:-..}
mkdir -p "$OUT/pc"
build() {
  cat head.html
  echo '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
  echo "<script>var UMV_EDITION = '$1';</script>"
  echo '<script>'
  echo '"use strict";'
  cat core.js octree.js world.js engine.js genworker.js weather.js play.js creatures3d.js mobs.js creatures-extra.js drops.js main.js
  echo '</script>'
  echo '</body></html>'
}
build phone > "$OUT/index.html"
build pc > "$OUT/pc/index.html"
