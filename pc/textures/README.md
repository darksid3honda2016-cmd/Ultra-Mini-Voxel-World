# Texture packs (PC edition)

Texture packs change how blocks look. They never change worlds or saves, and you can switch them while you play.
Open **Settings > Texture Library** (or the pause menu) to preview, apply, import, remove or restore packs, and to pick the
texture resolution (16, 32, 64, 128, 256 or 512 px). 512 px is a test setting: it needs a graphics card that takes 8192 px textures (the game drops to 256 px if not), and a 256 px pack is scaled up to fill it, so real 512 px detail needs a pack made at 512. The phone edition only has a 32/64 px switch.

## Where packs go
- `packs/` here: the packs that ship with the game. `packs.json` lists them.
- Windows app: drop a pack folder into `texturepacks` next to the game, then reopen the Texture Library.
- Browser: use **Import a pack folder**. The pack is kept in that browser.

## A pack folder
```
my-pack/
  manifest.json          required
  materials/materials.json
  terrain/  vegetation/  objects/  creatures/  effects/   images, any layout you like
  thumbnails/pack.png    optional, shown in the library
  LICENSE.txt
```
`packs/ultra-mini-default` is the game's own art exported as a template: copy it, rename the id, and repaint.

## manifest.json
```json
{ "format": "UMV-TEXTURE-PACK", "formatVersion": 1, "id": "my-pack", "name": "My Pack", "author": "You",
  "version": "1.0.0", "resolution": 256, "inherits": "ultra-mini-default",
  "materials": "materials/materials.json", "thumbnail": "thumbnails/pack.png",
  "gameCompatibility": { "formatVersion": 1, "engines": ["threejs"] } }
```
`id` is lower case letters, digits, dots, dashes or underscores. `resolution` is a power of two from 16 to 2048.
`inherits` names the pack that fills in anything yours leaves out; everything ends at Ultra Mini Default.

## materials.json
```json
{ "materials": {
  "terrain.grass.top": { "albedo": "terrain/grass_top.png", "normal": "terrain/grass_top_normal.png",
    "roughness": "terrain/grass_top_roughness.png", "ao": "terrain/grass_top_ao.png", "height": "terrain/grass_top_height.png" },
  "terrain.ore.gold": { "albedo": "terrain/ores/gold.png", "metallic": "terrain/ores/gold_metallic.png", "emissive": "terrain/ores/gold_glow.png" },
  "objects.planks": { "albedo": "objects/planks.png", "roughnessValue": 0.8, "metallicValue": 0 } } }
```
Material IDs are listed in `packs/ultra-mini-default/materials/materials.json`. Maps: `albedo` (colour), `normal`
(OpenGL style, green up), `roughness`, `metallic`, `ao`, `height` (grey, white is high), and `emissive` (what glows in the dark).
Any map you leave out uses a default. Images are PNG, WebP or JPEG, square, up to 2048 px. They are scaled to the
resolution picked in the game and drawn with crisp (nearest) filtering.

## Checks
The game refuses a pack with a clear reason when the manifest is missing or wrong, a path leaves the pack, or a
listed image is not in it. Unknown material IDs and unsupported formats (KTX2 for now) are listed as notes and skipped.
