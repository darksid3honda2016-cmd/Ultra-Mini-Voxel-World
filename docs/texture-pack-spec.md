# Ultra Mini Voxel: texture pack system (spec, summarised from the user's build sheets, 2026-12-11)

Scope: PC copy only (phones can't handle packs). Engine: our Three.js build; build only the Three.js adapter, keep the format engine-independent.

Architecture: Texture Pack Manager (install, remove, update, preview, switch) = Pack Registry + Asset Loader + Material Builder + Compatibility Checker, over an Engine Adapter Layer.

Per pack folder: manifest.json, textures/, materials/ (materials.json), terrain/, vegetation/, objects/, creatures/, effects/, thumbnails/, LICENSE.txt. PBR maps optional, beside their material.

Manifest: format "UMV-TEXTURE-PACK", formatVersion 1, packId, name, version, author, description, gameCompatibility {minimum, maximum}, assets {materials}, features.

Materials: unique IDs (terrain.grass.green, terrain.dirt.rich, terrain.stone.gray, wood.oak.bark, leaves.autumn.orange, water.clear, snow.fresh ...). maps: albedo, normal, roughness, metallic, ao, height (all six for the HD pack). properties: roughness, metallic, tiling, filter (nearest default), alphaMode. Missing maps fall back to defaults.

Validation: valid pack, format version, files present, material IDs valid, image sizes supported, no duplicate IDs, memory limit, game version. Reject with a clear message.

Loading: discover, validate, register, load, apply, save selection. Never touch world data or saves. Live switching, cached textures, release unused GPU memory, restore default on failure, no flicker.

UI: in-game Texture Library: active pack, list with author/version/resolution, preview, apply, import, remove, restore default, errors, storage use.

Features: global and partial packs, texture inheritance (partial packs fall back to Default), biome and seasonal packs, overrides, profiles, community packs (Windows app: a folder players drop packs into).

Resolutions: 16, 32, 64, 128, 256 for now, with a setting to test each (user will say which to remove). HD source maps at 256, downscaled for lower choices. Nearest filtering keeps voxel edges crisp.

First official packs: Ultra Mini Default (current look) and the HD collection from the user's concept art (grass/dirt, ores, lava rock, stardust, voidheart, pearls, trees).
