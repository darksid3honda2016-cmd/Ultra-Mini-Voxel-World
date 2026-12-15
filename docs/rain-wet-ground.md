# Rain, wet ground, puddles and snow (PC edition)

PC only. The phone edition keeps its older, lighter rain.

## What it does
- **Rain strength:** a shower starts as light rain and moves between light, heavy and storm (lightning only in storms), then eases off and stops. Streaks slant with the wind and get longer and denser as the rain gets heavier.
- **Wet ground:** each block column near the player keeps its own soil moisture and standing water. Dirt goes dry, damp, wet, mud, then waterlogged: it darkens, turns glossy, and low pixels of the texture fill first.
- **Puddles:** water runs off ledges into lower ground, levels out over flat ground, and spills over when a puddle is full. Pits and dips fill; slopes drain. Raindrops make ripple rings and the water reflects the sky and sun. After the rain, puddles soak in and dry over several minutes.
- **Plowed farmland:** water gathers in the furrows first while the ridges stay drier. Crops use the soil moisture: farmland turns watered at 46% and dries back at 20% or below.
- **Sand, grass, stone:** sand soaks water up fast and rarely puddles; grass drains well; stone and wood never soak but get a wet sheen, beads of water and bouncier splashes.
- **Snow:** snow builds up per column while it snows, a little deeper against walls and higher ground (drifts), using the snow texture. Above 36 F it melts, and the meltwater soaks in or runs off into puddles. Puddles freeze over when the air is below freezing.

## Settings
Settings > Rain and puddles: Low (64-block map, 500 streaks), Medium (96, 900), High (128, 1400, default), Ultra (160, 2200). Higher levels also add ripple layers and stronger reflections.

## How it is built (browser PC edition)
- `src/rainfx.js`: the simulation (block-column map around the player, updated five times a second, no per-voxel objects, no mesh rebuilds), rain levels, rain streaks, and the moisture API.
- `src/wetgl.js`: shader code added to the world shader on PC only. It reads one small texture (moisture, water, class + snow, ground height) and only changes the top face of the ground block.
- Moisture API for crops and future farming: `soilMoisture(x, z, y)` (percent, or -1 where not tracked), `soilState(percent)`, `soilInfo(x, z)` (moisture, state, surface wetness, water, saturation, drain rate, dry rate, snow, plowed).
- Moisture bands: 0-20 dry, 21-45 lightly moist, 46-70 moist, 71-90 very wet, 91-100 saturated.
- `wet-ground-profiles.json` holds every number (quality levels, per-ground physics, shader values and the twelve material profiles) for the Unity port.

## Plan items that don't map to the browser game
- Unity URP, Shader Graph, HLSL, MaterialPropertyBlocks and editor configuration: the live game is Three.js, so the same ideas are done in its own shader and code. The JSON above is the starting point for a Unity version.
- Puddle depth is shown in the shader (water level against the texture's height map) instead of new geometry, and furrows are the texture's relief, not raised mesh ridges, so the world never needs remeshing.
- Moisture is not saved with the world; it is rebuilt from the current weather when you load.
- The 8 mm voxel size and 2 m character height were left exactly as they are.
