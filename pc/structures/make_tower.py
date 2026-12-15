# Example: writes stone_tower.json for Ultra Mini Voxel World.
# Run it with:  python make_tower.py
# Then put stone_tower.json in the structures folder (or import it in game) and press L.
import json

HEIGHT = 10   # change these to make a different tower
WIDTH = 5

blocks = []
for y in range(HEIGHT):
    for x in range(WIDTH):
        for z in range(WIDTH):
            edge = x in (0, WIDTH - 1) or z in (0, WIDTH - 1)
            if edge:
                blocks.append({"x": x - WIDTH // 2, "y": y, "z": z, "b": "stone_bricks"})

# a doorway on the side facing you, and a lantern on top
for y in (0, 1):
    blocks.append({"x": 0, "y": y, "z": 0, "b": "air"})
blocks.append({"x": 0, "y": HEIGHT, "z": WIDTH // 2, "b": "lantern"})

with open("stone_tower.json", "w") as f:
    json.dump({"name": "Stone tower", "blocks": blocks}, f)
print("Wrote stone_tower.json with", len(blocks), "blocks")
