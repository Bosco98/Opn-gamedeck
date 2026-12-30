# Breakwater

Choose Breakwater in OpenDeck. Select a sport and press A to start. Each attempt has one player. The browser saves your best score for each event on the console.

## Play with a phone

Open the deck over HTTPS. Select **Connect phone** and scan the code. Use the stick on the phone to choose an event. Tap **Enable motion** and allow access if the browser asks. Hold the phone still in a comfortable position. Tap **Center** to set a new neutral position.

Hold the phone securely. Use small wrist movements. Tilt to steer or aim. A short flick can replace a button action in some events. Use the touch stick and buttons if sensors are unavailable. Tap **Events** to leave a round.

## Other controls

Use the arrow keys or WASD to steer. Space or J is A. Shift or K is B. Press P to pause and Y to return to the events. On a gamepad use the left stick, A, B, Start and Y. Enable Mouse on the console to aim with the pointer and use the left and right buttons.

| Event | How to play |
| --- | --- |
| Archery | Lead the moving target. Hold A to draw. Release at the mark or flick. |
| Basketball | Center the dot. Hold A and release at the mark. B selects a bank shot. |
| Canoeing | Alternate A and B or flick in rhythm. Steer through the flags. |
| Gliding | Climb through the hoops. A dives and B brakes. Flick for lift. |
| Bowling | Line up and tap A. Twist or steer to curve the ball. |
| Golf | Adjust loft with up and down. Release A or flick to hit. Allow for roll. |
| Powerboat | Hold A to accelerate. Release or brake with B before a turn. |
| Fencing | Tap B on the red cue to parry. Tap A or flick to lunge. |
| Table tennis | Track the bounce. Tap A at the stripe. B changes the target corner. |
| Flying disc | Aim through both hoops. Release A or flick. Steer toward the pad. |
| Cycling | Tap A in rhythm. Draft behind another rider. Pull out and sprint with B. |
| Wakeboard | Cross a wake. Tap A or flick to spin. Center the board before landing. |

## Verification

Run `npm --prefix games test` from the repository root. Build the games and start the console dev server on port 5174. Run `python games/tests/breakwater.py` with Playwright and Chromium for the in-memory phone test. Physical device checks require an HTTPS host and phones with motion sensors.
