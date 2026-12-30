# Breakwater

Choose Breakwater in OpenDeck. Select a sport and press A to start. Each attempt has one player. The browser saves your best score for each event on the console.

## Play with a phone

1. Open the deck over HTTPS. Select **Connect phone** and scan the code.
2. Select Breakwater. Hold the phone securely in one hand. Use the touch stick to choose a sport.
3. Tap **Enable motion**. Allow motion access. Keep your usual grip throughout setup.
4. For Bowling and Table tennis, use the slide setup below. For other sports, point at the center of the TV and tap **Set center**. Follow the target to the left edge and the top edge. Tap the large button at each position.
5. Return to the center and tap **Finish setup**. Tap **Center** to repeat setup. The round stops during setup.

**Steady** gives the finest control. Tap it for **Normal** or **Sensitive**. The game calculates a direction from the orientation of your phone. It does not use the camera. If heading data is unavailable, tilt the phone instead. Select **Use touch** if you cannot complete setup.

Roll your wrist to steer in Gliding, Powerboat, Wakeboard, Canoeing and Cycling. In Gliding, point up to climb. In Bowling and Table tennis, move the phone sideways. In the remaining sports, point to aim or move. The game adjusts sensitivity for each sport.

In Golf and Flying disc, point first. Hold **A** to lock the guide. Make a short vertical flick for golf or a sideways flick for the disc. Release A without a flick to cancel. Each hold can launch one shot. Tap **Flick on** to switch to button control. Canoeing still starts with flicks disabled.

For Bowling and Table tennis, keep the screen facing you and move your whole hand to the right by about a hand’s width. Bring it back and tap **Finish setup**. Use short sideways movements to line up with the pins or follow the ball. The accelerometer estimates each movement. Tap **Center** to reset your position if it drifts. If the sensor is unavailable, choose **Use thumb instead** and drag the slider to move.

For Bowling, slide to line up and hold **A**. Dip the phone slightly, then flick up in a short underarm arc. Turn your wrist during the lift to hook the ball. The release sets the speed and curve. Steering after release has no effect on a flicked ball.

For Table tennis, follow the bounce. Hold **A** to set the paddle position. Sweep left or right at the stripe to choose the return corner. Brush up for topspin or down for backspin. Release A between strokes.

Use small wrist movements and keep a firm grip. Tap **Flick on** to return to button controls.

For Cycling, gently rock the phone forward and back through your centered position. Each direction pushes one pedal. Aim for 55 to 110 rpm. Roll to steer and hold B to sprint. Hold A to cruise.

The screen pulses when you shoot and on impact. Phones that support browser vibration can also vibrate. On iOS, expect visual feedback only.

## Other controls

Use the arrow keys or WASD to steer. Space or J is A. Shift or K is B. Press P to pause and Y to return to the events. On a gamepad use the left stick, A, B, Start and Y. Enable Mouse on the console to aim with the pointer and use the left and right buttons.

| Event | How to play |
| --- | --- |
| Archery | Lead the moving target. Hold A to draw. Release at the mark. |
| Basketball | Center the dot. Hold A and release at the mark. B selects a bank shot. |
| Canoeing | Alternate A and B in rhythm. Steer through the flags. |
| Gliding | Climb through the hoops. A dives and B brakes. |
| Bowling | Line up and tap A. Twist or steer to curve the ball. |
| Golf | Adjust loft with up and down. Release A to hit. Allow for roll. |
| Powerboat | Hold A to accelerate. Release or brake with B before a turn. |
| Fencing | Tap B on the red cue to parry. Tap A to lunge. |
| Table tennis | Track the bounce. Tap A at the stripe. B changes the target corner. |
| Flying disc | Aim through both hoops. Release A. Steer toward the pad. |
| Cycling | Tap A in rhythm. Draft behind another rider. Pull out and sprint with B. |
| Wakeboard | Cross a wake. Tap A to spin. Center the board before landing. |

## Verification

Run `npm --prefix games test` from the repository root. Build the games and start the console dev server on port 5174. Run `python games/tests/breakwater.py` with Playwright and Chromium for the in-memory phone test. Run `python games/tests/motion.py` for simulated sensor and permission checks. Physical device checks require an HTTPS host and phones with motion sensors.
