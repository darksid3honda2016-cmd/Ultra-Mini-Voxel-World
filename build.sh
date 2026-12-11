#!/bin/sh
# Rebuilds the single-file game from src/ into "Ultra Mini Voxel World_index.html".
cd "$(dirname "$0")/src"
{ cat head.html
  echo '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
  echo '<script>'
  echo '"use strict";'
  cat core.js world.js engine.js play.js mobs.js main.js
  echo '</script>'
  echo '</body></html>'
} > "../Ultra Mini Voxel World_index.html"
