# Alta GT model

The game loads two meshes from Sculta 0.6.0. Use Python 3 and put the Sculta
executable on the PATH, or set SCULTA to its location. Run this from the racing folder.

```sh
python3 model.py Alta-GT.png
```

This builds the shell and wheel GLBs and renders an assembly preview.
Omit the PNG argument to build just the playable meshes.

- `alta.sculta` defines the body stations, canopy, rear lamps, wing, mirrors and trim.
- `wheel.sculta` defines one wheel, including the tire cavity, disc and spokes.
- `car.js` groups the meshes by material. It makes four copies of the wheel
  and rotates them according to distance and front steering. It adds paint,
  stripes, glass reflections, shadows and lights.
- `scenery.js` builds the circuit. See [texture sources](alpine/README.md).
- `circuit.js` holds the simulation. The circuit and car dimensions use metres.

The source uses Z up and Y forward. The exported meshes use Y up and face
negative Z. Keep the wheel radii and axle offsets in sync with `car.js`.

## Dusk rendering

The competition mesh includes a wing lip, braces, tail-light bezels, wing pins,
rear deck vents, tow ring and rolled exhaust rims. The body shader adds road
grit below the boot. A warm reflection probe and cool sky fill light the car.
The rear lamp spill increases when the driver brakes. The lake uses three
travelling waves and a reflection sampled from the alpine sky.

The tire effects in `spray.js` use a fixed pool of 400 instanced quads. Wheel
position, steering, braking and shoulder contact determine the emission rate
and dust color. The visual effects only read the simulation.

The track mesh and the tire simulation use the same drainage profile in
`drainage.js`. Puddles use approximate reflections of the sky and rear lights.
The wet tires emit spray and the outer curb emits dust. The batcher in
`model-batches.js` preserves the mounting transforms of repeated Sculta parts.
