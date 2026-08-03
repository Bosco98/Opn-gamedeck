# Product

## Register

product

## Users

Friends and families playing local multiplayer games together, with a shared laptop or TV as the game screen and each player's phone as a controller. The SDK also serves web-game developers who need controller sessions, device input, and reusable control profiles without implementing networking themselves.

## Product Purpose

Opn-gamedeck turns ordinary phones into persistent controllers for a console-like browser game deck. Players should scan once, understand their controls immediately, and move between games without reconnecting. Developers should be able to add cartridges against a stable, typed controller contract.

## Brand Personality

Playful, direct, and dependable. The experience should feel energetic enough for a shared game night while staying clear under time pressure and trustworthy when asking for device permissions.

## Anti-references

Do not imitate a general-purpose game engine, expose transport or room-management internals to players, or resemble a dense developer dashboard during play. Avoid tiny low-contrast instructions, unexplained icons, hidden controller state, and permission prompts that block all non-sensor controls.

## Design Principles

- Make every controller state visible on both the phone and shared screen.
- Explain controls at the moment they become relevant, using the labels players can see and press.
- Keep setup out of the way after one successful connection.
- Preserve a usable non-sensor path when motion access is unavailable or declined.
- Favor immediate, tactile feedback over decorative interface chrome.

## Accessibility & Inclusion

Keep essential instructions readable at phone and TV distance, maintain strong text contrast, and provide keyboard or button fallbacks for motion steering. Device-permission requests must be opt-in, explain why access is needed, and give concrete recovery steps after denial. Respect reduced-motion preferences for nonessential animation.
