# Ultra Mini Voxel World: visual quality standard

Set by the owner on 2026-12-15. Every 3D model, 2D texture, terrain block, plant, creature, character and structure follows it.
Texel density (texture detail) and voxel geometry (shape detail) are separate systems; both are tuned so things hold their detail close up and far away.

Scale: one block = 1 m. Texel size = 1000 mm / tile pixels.

## Geometry detail tiers

| Tier | Size | Where it lives in the game |
|---|---|---|
| Ultra | 1 mm | Octree micro tier (depth 10 = 1/1024 m). Precision chisel finest step, sculpt detail 1 mm. Close-up assets only. |
| Enhanced | 5 mm or finer | Precision chisel / sculpt 3.9 mm (1/256 m). |
| Standard | 10 mm or finer | Precision chisel / sculpt 7.8 mm (1/128 m). |
| Coarse building | 25 cm, 6.25 cm | Chisel and fine chisel for fast building. |

Cells are powers of two so carved blocks stay exact in the octree; each tier is the nearest power-of-two size at or under the target.

## Texture resolution by asset size and distance

| Asset | Map size | Texel size |
|---|---|---|
| Block tile, phone default | 64 px (phone standard; 128 px HD and 32 px classic to choose) | 15.6 mm (7.8 mm at 128 px) |
| Block tile, PC default | 128 px | 7.8 mm (10 mm tier) |
| Block tile, PC HD / ultra | 256 / 512 px | 3.9 mm (5 mm tier) / 2 mm |
| Creatures, characters, props (up to about 2 m) | 1024 px | about 1 to 2 mm |
| Large close-up assets (bosses, big structures) | 2048 px | about 1 mm |
| Hero assets seen very close | 4096 px (PC only) | under 1 mm |
| Thumbnails, far-only items | 512 px | n/a |

Block tiles are capped at 512 px because all 256 tiles share one atlas per map (16 x 512 = 8192 px); 1024 px tiles would need a 16384 px atlas, past many graphics cards.

## Texel density rule

Surfaces that touch use the same texel density. A pack that draws only some blocks is not allowed to leave the rest at 32 px art:
the game fills every tile the pack doesn't draw with the micro-voxel fill (src/texpacks.js `tpMicro`), which rebuilds the 32 px art at the
chosen size as small raised cubes (lit top-left edges, shaded side faces, recessed mortar and gaps, fine material grain), so a cobble wall
next to HD grass has the same density.

## Texel detail

Each texel carries its own detail, not just more pixels: the micro fill gives every texel cube edges, side shading and fine material grain
(stone speckle, wood streaks, brushed metal), and pack art scaled down from its source size gets an unsharp pass inside each tile so
texels stay crisp instead of soft blends.

## Texture maps

Albedo, normal, roughness, ambient occlusion and height for every material on PC (metallic and emissive where the material needs them).
Packs may ship them; anything missing is derived from the albedo or the micro fill's own height. Phones load albedo (plus emissive glow).

## Rendering

- Crisp voxel edges: nearest filtering up close (no smoothing of texels).
- No blur or shimmer far away: tile-aware mipmaps (never mixing neighbouring tiles), sampled with matching gradients.
- No blurry textures: art is never scaled up with smoothing; sizes above the source go through the micro fill.

## Platforms

| | Phone (index.html) | PC (pc/index.html, Windows app) |
|---|---|---|
| Default pack | Ultra Mini HD, 64 px, albedo | Ultra Mini HD, 128 px, all maps |
| Options | 32, 64, 128 px | 16 to 512 px, Realistic, Ultra parallax, SSAO |
| Speed goal | 60 fps; the game lowers render scale before dropping below 30 fps | refresh-rate cap |

Saved choices from before this standard move once to the new defaults; anything a player picks after that is kept.
