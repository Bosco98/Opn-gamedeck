# Sunset Lines art

The four downhill events use the same articulated rider and longboard. Boardwalk retains its original trick-course renderer. Each .sculta file is an editable model in metres. The exported .glb files and the two WebP panoramas ship with the game. Rebuilding assets is optional.

## Meshes

From this directory, use Sculta 0.6.0 to export all 11 models.

```sh
for file in *.sculta
do
  sculta eval --unit m --pivot origin --scene --out "${file%.sculta}.glb" "$file" || exit 1
done
```

Preserve the origin. Sculta converts Z-up source coordinates to Y-up glTF coordinates. The rider uses the original local pivots. The board attaches at the deck, 118 mm above the skating surface. The shoe pivots are at the ankles. The riding rig in sunsetRider.js positions the limbs between the shoulders, hips, wrists and ankles. Material names identify the fabric and skin colors used by the two riders.

The coastal guesthouse and power pole share their geometry across repeated locations. The loader combines the static parts of each prop into one draw and keeps the vertex colors. Only Sunset Lines loads the meshes.

Preview one model with the Sculta renderer.

```sh
sculta render --scene --view iso --aa --size 900 --out /tmp/board.png board.sculta
```

## Panoramas

Run the following commands with Python 3, NumPy, SciPy and Pillow installed. Each command generates a 4096 × 1536 WebP texture from a fixed seed. Run them separately to reduce memory use.

```sh
python3 horizon.py bay
python3 horizon.py ember
```

Rain Chase uses bay. Last Light and High Stakes use ember. Cloud Courier uses the upper cloud layer from bay.
