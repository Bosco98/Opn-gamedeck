# Breakwater

Choose Breakwater in OpenDeck. Select a sport and press A to start. Each attempt has one player. The browser saves your best score for each event on the console.

## Play with a phone

1. Open the deck over HTTPS. Select **Connect phone** and scan the code.
2. Select Breakwater. Hold the phone securely in one hand. Use the touch stick to choose a sport.
3. Tap **Enable motion**. Allow motion access. Keep your usual grip throughout setup.
4. For Basketball, Bowling and Table tennis, use the slide setup below. For other sports, point at the center of the TV and tap **Set center**. Follow the target to the left edge and the top edge. Tap the large button at each position.
5. Return to the center and tap **Finish setup**. Tap **Center** to repeat setup. The round stops during setup.

**Steady** gives the finest control. Tap it for **Normal** or **Sensitive**. The game calculates a direction from the orientation of your phone. It does not use the camera. If heading data is unavailable, tilt the phone instead. Select **Use touch** if you cannot complete setup.

On your first motion round in each of the ten events below, follow the practice cues on the console and phone. Tap **Skip** to start immediately. Tap **Play** after the last movement. Practice does not change your personal best. Select **Practice** on the event screen to repeat the lesson. The console remembers your choice for each event.

| Sport | Phone movement |
| --- | --- |
| Archery | Hold A and draw toward your chest. Keep aiming. Release A at the mark. |
| Basketball | Slide sideways to center the dot. Hold A, lift the phone and snap your wrist forward. |
| Canoeing | Tilt to one side. Dip the top and pull toward you. Lift to reset. Switch sides for speed or repeat a side to turn. |
| Cycling | Rock forward and back, or hold the phone horizontally and push each end in turn. Roll to steer. Increase cadence to sprint. A changes gears. Hold the nose down to reduce drag. |
| Fencing | Make short pushes or pulls to step. Sweep sideways to parry. Hold A and push to thrust. Raise or lower the tip to change guard. |
| Flying disc | Aim. Hold A, turn across your body and snap back through center. Roll to curve the disc. The release sets its flight path. |
| Gliding | Roll to bank. Lower the nose to gain speed or recover from a stall. Raise it to climb. Hold a bank in a thermal for lift. |
| Golf | Point to set direction and loft. Hold A, tip back and swing forward through the starting angle. Roll to curve the shot. |
| Powerboat | Tip forward to accelerate. Roll to steer. Pull back to brake or raise the bow at a wave. Level to land. |
| Wakeboard | Roll toward the wake. Dip, then lift as you cross. Twist to spin. Level both axes before landing. |

For Basketball, Golf and Flying disc, release A before the final movement to cancel. Use **Use touch** to switch to buttons if your browser does not report linear acceleration.

For Basketball, Bowling and Table tennis, keep the screen facing you and move your whole hand to the right by about a hand’s width. Bring it back and tap **Finish setup**. Use short sideways movements to line up with the pins or follow the ball. The accelerometer estimates each movement. Tap **Center** to reset your position if it drifts. If the sensor is unavailable, choose **Use thumb instead** and drag the slider to move.

For Bowling, slide to line up and hold **A**. Dip the phone slightly, then flick up in a short underarm arc. Turn your wrist during the lift to hook the ball. The release sets the speed and curve. Steering after release has no effect on a flicked ball.

For Table tennis, follow the bounce. Hold **A** to set the paddle position. Sweep left or right at the stripe to choose the return corner. Brush up for topspin or down for backspin. Release A between strokes.

Use small wrist movements and keep a firm grip. Tap **Flick on** to return to button controls.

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

Run `npm --prefix games test` from the repository root. Build the games and start the console dev server on port 5174. Run `python games/tests/breakwater.py` with Playwright and Chromium for the in-memory phone test. With the games dev server running on port 5176, run `python games/tests/practice.py` for 60 Hz and 30 Hz gesture replays. Run `python games/tests/motion.py` for simulated sensor and permission checks. Physical device checks require an HTTPS host and phones with motion sensors.
