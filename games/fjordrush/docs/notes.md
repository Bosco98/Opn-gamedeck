# Notes

What the code cannot say by itself: reasons, measured numbers and traps. One heading per part of the game.

## Loop

The rules run 60 steps a second. A frame draws between the last two steps, so movement stays smooth on a 144 Hz screen. After a stall the loop catches up by at most a tenth of a second instead of running many steps at once.

## Simulation

Gate placement comes from the seed handed to `slalom`. The same seed and the same keys give the same run, which makes replays and the tests possible.

## Last Light

The solo descent loads on selection. It uses a 120 Hz simulation for ski contact on the rollers. The shared menu owns pause, restart, results and return to the library. The Last Light HUD uses a shadow root to keep its touch controls out of the phone menu. The hip and boot positions define the leg joints. The shin sets the angle of the boot cuff. The snow tracks use the same ski spacing as the model.
