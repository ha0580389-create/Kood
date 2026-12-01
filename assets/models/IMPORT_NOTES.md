# Imported models

- `RoyalFortress.glb.gz`: converted from the user-provided `royal_fortress.obj/.mtl` model.
- `DesertVillage.glb.gz`: converted from the user-provided `desert_village_small_a.obj/.mtl` model.
- Files are gzip-compressed GLB containers. The game decompresses them locally in the browser before parsing them with its existing Three.js GLTFLoader.
- The source archive did not include a license statement. Confirm redistribution rights for the original pack before distributing the game publicly.


## Cavalry model

- `CavalryLight.glb.gz`: converted from the user-provided `cavalry_light.obj/.mtl` model in the military units pack. Player cavalry clothing is recolored blue in-game; enemy cavalry keeps the red palette.
- The mounted unit uses one unified horse-and-rider model. The previous separately assembled horse and rider models are no longer loaded, reducing startup downloads.
