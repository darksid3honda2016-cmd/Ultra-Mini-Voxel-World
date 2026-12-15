# Ultra Mini Voxel World: PC edition

Two ways to play on a PC:

- **Installer (Windows):** download `Ultra-Mini-Voxel-World-Setup.exe` from this folder and run it. It installs for your user account (no admin needed), adds a Start menu entry and a desktop shortcut, and can be removed from Windows Settings > Apps or with "Uninstall Ultra Mini Voxel World" in the Start menu. The installer is not code-signed yet, so Windows SmartScreen may show "Windows protected your PC": choose **More info**, then **Run anyway**.
- **Browser (Three.js):** open `index.html` here, or play at the game page. Same game, same saves format.

The installed game has a `texturepacks` folder next to the game for texture packs.

## Texture packs
Open Settings > Texture Library to switch packs and pick 16 to 512 px textures. Drop pack folders into the `texturepacks` folder next to the game. See `textures/README.md` for how to make one.

## Rain and puddles
Rain now wets the ground block by block: dirt turns to mud, puddles fill low ground and plowed furrows, snow piles up and melts into runoff. Open Settings > Rain and puddles to pick Low, Medium, High or Ultra. See `docs/rain-wet-ground.md`.

## Structures
Press **L** in the game to build structures made with Python, Claude or ChatGPT, and **U** to undo the last one. See `structures/README.md` for how to make them.
