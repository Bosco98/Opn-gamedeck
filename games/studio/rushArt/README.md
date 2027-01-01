# Copper Rush art

The shipped game loads the exported GLB and WebP files. No modeling tools are required to play.

## Rider and bicycle

Use the Rust Sculta CLI in the bike directory to rebuild the three source models.

```sh
cd bike
for part in summit jersey alloy
do
  sculta eval --scene --out "$part.glb" "$part.sculta"
done
```

The full-face helmet, jersey, pack and frame are separate parts. The rig in rushBike.js adds the drivetrain, steering, pedals, suspension and articulated limbs. Forward is negative Z in the game. A model unit is one metre.

## Environment

Use Python 3 with Pillow, NumPy and SciPy. The signage generator uses Liberation Sans Bold Italic. The scripts write beside their source files.

```sh
python3 land/alpine.py
python3 land/spruce.py
python3 trail/dirt.py
python3 trail/atlas.py
```

The generators use fixed seeds. The terrain, lift and timber structures are meshes made at runtime. Both courses take their centre lines, jump profiles and obstacle locations from rushRide.js. The boardwalk uses the same bank function as the bike rig.
