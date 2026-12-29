# Pip's Acorn Quest

A tiny original 2D side-scrolling platformer starring Pip the fox. It runs entirely in the browser with plain HTML, CSS, Canvas, and Web Audio. No libraries, no image files, no network access, no build step.

## Play

Double-click `index.html` (or open it in Chrome / Edge / Firefox).

| Action | Keys |
| --- | --- |
| Move | `←` `→` or `A` `D` |
| Jump (hold for higher) | `Space`, `↑`, or `W` |
| Run | `Shift` (hold) |
| Pause / resume | `P` or `Esc` |
| Mute / unmute | `M` |
| Confirm / start | `Enter`, `Space`, or click / tap the screen |

Touch buttons appear automatically on phones and tablets.

## The Adventure

- **Three handcrafted stages:** Sunny Meadow (1-1), Breezy Cliffs (1-2), Starlight Ruins (1-3), each with its own theme, music, and hazards.
- **Power-ups:** bump a `?` block with an acorn to release the Golden Acorn. Grab it to become Super Pip, break bricks with your head, and take an extra hit before shrinking.
- **Friends and foes:** stomp Gloomps and flap around Flappers. Never touch a Spiky or a row of spikes.
- **Switches:** springs launch you sky-high, moving platforms carry you across gaps, and one-way platforms let you jump up through them.
- **Checkpoints, lives, and score:** checkpoints save your respawn spot. Collect 100 coins for an extra life. Clear bonuses and leftover time add to your score, and your best run is stored in your browser.
- **Juice:** variable-height jumps, coyote time, jump buffering, particle effects, screen shake, synthesized sound effects, and a chiptune soundtrack for every world.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, header controls, canvas, touch buttons |
| `style.css` | Arcade cabinet styling and responsive layout |
| `game.js` | Level data, physics, rendering, input, and sound |

Total size is well under 1 MB. All artwork is drawn procedurally and all audio is synthesized at runtime, so the game works fully offline.
