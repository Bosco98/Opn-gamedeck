# OpenDeck upstream games

Run `npm --prefix games run build` from the repository root after installing the SDK and game dependencies. Use Node 24, Python 3.10 or later and Git with GitHub access. The build needs the npm registry and GitHub. It fetches specific revisions with a file allowlist, installs locked dependencies with lifecycle scripts disabled and runs Vite in temporary directories. Review all code changes before updating a commit in `build.py`.

Each new title has an independent game page with a separate Classic input bridge, credits and a source archive. The game maintains its own simulation, rendering and menu state. The phone controls one seat. G-Force X and Circuit Series use native controllers for local split screen.

| Library entry | Changes |
| --- | --- |
| Aurelia | Original island and progression. Replaced soundtrack and audio layer with local effects. Select opens the map. X and Y turn the camera. |
| G-Force X | Original ships, courses and race simulation. Uses procedural lettering, system fonts and CC0 field recordings. Removed online racing from the menu and disabled pack loading. Phone controls cover steering, pitch, acceleration, boost, braking and spin. Double-tap a slide button for a side attack. |
| Circuit Series | Rolling Start code with replacement title, course signs, car graphics, sponsors and synthesized engine. No upstream recordings. Use the local split screen option for a second driver. |

Keep each credits page and source.zip with its game. The G-Force X modifications are distributed under AGPL-3.0-only. The source archive includes the game source, license, package lock, build configuration and OpenDeck adapter files. For the full console and SDK see the OpenDeck repository. Run the game build again before testing changes to upstream sources or adapters.

## Checks

Run `npm --prefix games test`. Start the console dev server on port 5174. Install Python Playwright and Chromium. Run `python -B games/tests/upstream.py` for a phone interface test using an in-memory transport. Set SNAP to an existing folder to capture screens. The software renderer can take several minutes. This check covers launching, starting a session, input, pausing, resuming and leaving. It does not complete the campaigns or validate a physical phone.

Splotch and Fjordrush have draft input mappings only. They are excluded from the registry. The other five titles below are reference links only.

## Source review

| Source | Findings |
| --- | --- |
| [Splotch](https://github.com/GabrielHub/splotch) | MIT. Keep the license and review the notices in public/licenses. |
| [Aurelia](https://github.com/ammosu/aurelia-isle-of-light) | MIT. Keep the notice and check the asset inventory before release. |
| [Rolling Start](https://github.com/takJohn/rolling-start) | MIT covers original code. Artwork, music, sound effects, voices and branding have separate terms, including embedded files. |
| [Lommehopp](https://github.com/Walgermo/lommehopp) | MIT covers original code. Music has separate terms. Check THIRD_PARTY.md and preserve verification for Fjordrush. |
| [G-Force X](https://github.com/farst8/G-FORCE-X) | AGPL v3. Review distribution boundaries and offer users the corresponding source of the modified game. Retain sound and font credits. |
| [NBA-T](https://github.com/MOHAMED-EL-HADDIOUI/NBA-T) | Found notices for dependencies only. No game reuse grant confirmed. |
| [Turbo Tails](https://github.com/LLM-4-People/turbo-tails) and [Ridge Rivals](https://github.com/bhaisley/ridge-rivals) | No game reuse grant confirmed. |
| [Sora Drift](https://github.com/somnath-07/sora-drift/blob/HEAD/LICENSE) | Link sharing allowed. Obtain written permission for modification and hosting. |
| [Down the Wall](https://anstap-ride.pages.dev/) | No verified upstream repository or license found. |
