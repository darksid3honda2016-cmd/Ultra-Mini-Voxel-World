# Structures (PC edition)

Build things in Ultra Mini Voxel World from a file made with Python, Claude or ChatGPT.

## Quick start

1. In the game, press **L** (or Pause > Structures).
2. Pick a structure and press **Preview**. A see-through copy appears in front of you.
3. Walk and look to move it, then:
   - **Enter** builds it
   - **R** turns it a quarter turn
   - **Arrow keys** move it left, right, away and closer; **Page Up / Page Down** raise and lower it
   - **Esc** cancels
4. **U** undoes your last build (up to the last 5). Undo only puts back blocks the build placed and that you have not changed since.

In **Creative** a build is free and replaces what is in the way (never chests, barrels, crates or protected spots).
In **Survival** it takes the blocks from your bag, only fills empty space and plants, and Undo gives the blocks back.

## Getting a structure into the game

- **Windows app:** put `.json` files in the `structures` folder next to the game (the Structures menu has an **Open structures folder** button). They show up next time you press L.
- **Browser:** press **Import .json files** in the Structures menu, or drag `.json` files onto the game window.
- **Paste:** copy the JSON from Claude or ChatGPT, paste it in the box in the Structures menu, and press **Preview pasted** (or **Save pasted** to keep it).

The game only reads the JSON. It never runs a `.py` file or any other code, so a shared structure file can't harm your computer.

## Making one with Claude or ChatGPT

1. In the Structures menu press **Copy AI prompt**. It copies the format and every block name.
2. Paste it into Claude or ChatGPT and finish the last line, for example: "a two-floor stone house with a balcony and a door facing me".
3. Copy the reply and paste it in the Structures menu box. Extra words or ```json fences around the JSON are fine.

## The format

```json
{
  "name": "Small hut",
  "boxes": [
    { "from": [-2, -1, 0], "to": [2, -1, 4], "b": "cobble" },
    { "from": [-2, 0, 0], "to": [2, 2, 4], "b": "planks", "hollow": true },
    { "from": [0, 0, 0], "to": [0, 1, 0], "b": "air" }
  ],
  "blocks": [
    { "x": 0, "y": 2, "z": 2, "b": "torch" },
    [1, 0, 2, "chest"]
  ]
}
```

- One unit is one block. **x** goes left to right, **y** goes up, **z** goes away from you. **y 0** is the ground you stand on, **y -1** is the floor layer.
- The structure is centred left to right and starts 3 blocks in front of you, turned the way you face.
- **boxes** fill every block from `from` to `to`. `"hollow": true` makes only the shell, good for rooms.
- **blocks** are single blocks, as `{"x", "y", "z", "b"}` or `[x, y, z, "name"]`. A plain list of blocks also works.
- Later entries win, so carve doors and windows with `"air"` after the walls (air clears blocks in Creative only).
- Limits: 20,000 blocks, 96 blocks on any side, 2 MB per file. Unknown block names are skipped and listed.
- Common names from other games also work: cobblestone, oak_planks, oak_log, bricks, stone_brick, glass_block, snow_block.

## Python

`make_tower.py` in this folder writes `stone_tower.json`. Run `python make_tower.py`, then move the file into the structures folder or import it. `example_stone_tower.json` is what it makes.

## Block names

air, stone, cobble, dirt, grass, sand, gravel, clay, sandstone, snow, flow1, flow2, flow3, flow4, log, log_x, log_z, leaves, pine_leaves, planks, dark_planks, plank_slab, moss_stone, lichen_stone, cracked_stone, coal_ore, copper_ore, iron_ore, brick, glass, stained_glass_red, stained_glass_amber, stained_glass_yellow, stained_glass_green, stained_glass_blue, stained_glass_purple, concrete, metal_block, thatch, tallgrass, grass_short, grass_tall, grass_wild, clover, weeds, leafy_plant, flower_white, pebbles, rock_small, moss_patch, flower_red, flower_yellow, flower_blue, berry_bush, bush_empty, deadbush, seagrass, cactus, torch, campfire, mud, basalt, ash, magma, lflow1, lflow2, lflow3, obsidian, jungle_leaves, fern, reeds, vine, table, chair, bookshelf, barrel, crate, rug, spikes, palisade, dart_turret, alarm_bell, workbench, kiln, chest, door_cx, door_cz, door_ox, door_oz, roots, brazier, brazier_lit, gate, lantern, charge, pine_log, stone_bricks, mossy_bricks, cracked_bricks, chemist_bench, drying_rack, bed, bedroll, concrete_red, concrete_yellow, concrete_blue, foundation, log_wall, wood_roof, thatch_roof, tin_ore, glow_ore, glow_lamp, deepstone, voidsteel_ore, farmland, farmland_wet, wheat_0, wheat_1, wheat_2, wheat_3, crystal_ember, lamp_ember, crystal_frost, lamp_frost, crystal_verdant, lamp_verdant, crystal_storm, lamp_storm, crystal_void, lamp_void, amethyst_ore, gold_ore, silver_ore, stardust_ore, voidheart_ore, gold_block, silver_block, star_lamp, pearl_node, pearl_cluster, pearl_node_w, pearl_cluster_w, pearl_lamp, autumn_leaves, autumn_snow_leaves, snow_leaves, mushroom, snow_cap, xmas_tree, dense_leaves, pine_foliage, autumn_red, autumn_orange, autumn_gold, snowy_foliage, moss_block, packed_snow, bark_block, cosmic_wood, cosmic_leaves, cosmic_moss, cosmic_vine, cosmic_bloom, cosmic_fern, astral_crystal, void_crystal, sapling, flow5, flow6, flow7, candle, pumpkin, jack_o_lantern, hay_bale, pumpkin_vine, cobweb, old_fence, old_fence_z, gravestone, gift_red, gift_blue, gift_green, candy_cane, candy_block, ice, gingerbread, icing, xmas_glow, shardrock, giant_azure, giant_sapphire, giant_violet, giant_rose, giant_emerald, giant_amber, bee_nest_0, bee_nest_1, bee_nest_2, bee_nest_3, bee_nest_4, bee_nest_5, beehive_0, beehive_1, beehive_2, beehive_3, beehive_4, beehive_5, honeycomb_block, copper_block_0, copper_block_1, copper_block_2, copper_block_3, copper_wax_0, copper_wax_1, copper_wax_2, copper_wax_3
