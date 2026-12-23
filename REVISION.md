# REVISION.md — Storm Surge GP, revision pass

What the first build got wrong, found by running the race and looking at the
screenshots, and what changed. Two screenshot-review rounds, not one.

## Round 0 — the race did not work (Node proof, before any screenshot)

1. **Track progress was measured from the wrong origin.** `indexAtProgress`
   and `nearestOnTrack` measured distance from spline sample 0, but progress is
   counted from the start line (`START_INDEX` = 23). The autopilot aimed at a
   point ~180 px behind itself, circled the start line, and phantom laps
   counted (3 laps in 10 seconds). Fixed by anchoring cumulative distance at
   `START_INDEX` in both functions.
2. **The first wrap over the start line counted a lap.** The grid sits behind
   the line, so crossing it to begin lap 1 incremented the lap. Added a
   `started` flag: the first wrap starts lap 1, later wraps count laps.
3. **The autopilot never spent OIL or SHIELD.** It held one item forever and
   stopped picking up boxes (2 pickups per race). Now it drops oil when a rival
   is close behind and uses a shield at once. Pickups rose to 10–15 per race.
4. **Oil could spin its own dropper.** The "safe for the first second" rule was
   a comment, not code. The oil now carries its owner and skips them while
   `age < 1`.

## Round 1 — screenshot review (4 frames)

5. **Headless Chrome's viewport is the window minus 87 px.** `--window-size
   1280,800` gives a 1280x713 viewport, so the top strip and footer were cut
   off. Capture at 1280x887 and crop to 1280x800.
6. **The storm gauge lied.** The drift bonus refilled the gauge while the gate
   was open, so it read 100% after the gate had closed. The bonus now only
   applies while the gate is closed.
7. **The flood gate never opened in a race.** Storm started at 30 and filled
   too slowly. Now it starts at 70 and the gate stays open 20 s (longer than a
   lap), so the gate opens once per race around lap 2–3 and the player can
   reach it. Verified in the Node proof: the player takes the shortcut.
8. **Juno's line overlapped the panel title.** Split into two lines, panel
   208 → 240 px tall.
9. **Karts read too small.** Camera zoom 1.35x; the player kart is now ~50 px.
10. **The causeway dominated the frame.** Narrowed 84 → 64 px outer, 70 → 50 px
    inner; ground brightened for the dusk look.
11. **PNG screenshots were 390–540 KiB**, over the 256 KiB cap. Converted to
    JPEG quality 88: 107–128 KiB each.

## Round 2 — screenshot review (4 frames)

12. **Shots 3 and 4 showed the results screen, not the race.** The staging
    simulated a fixed 52/150 s, past the finish. Shot 3 now stops the moment
    the player is on the causeway; shot 4 stops on the final stretch
    (lap 3, progress > 0.9) with a FINAL LAP! toast.
13. **The finish banner disagreed with its own results list.** Finished karts
    were ranked by progress, so the banner said 3rd while the list said 6th.
    `rankKarts` now ranks finished karts by finish time first, and the banner
    lists all eight karts in position order.
14. **Finish times were raw floats** (`40.91666666666563`). Now one decimal
    (`40.9s`); unfinished karts show their lap.
15. **The decision box claimed the gate was open when it was not.** Shots 1
    and 2 forced the box open without opening the gate. The staging now opens
    the gate (storm 100, 15 s) before opening the box, so the claim is true.
16. **The title screen threw and froze the game.** Removing the `JUNO_LINE`
    import left one reference in the title banner: a `ReferenceError` on the
    first frame killed the animation loop, so the game never left the title
    screen (screenshot staging never hit that branch, which is why the race
    frames looked fine). The line is now a literal. Verified by pixel check:
    all five title lines render.

## Proof

Node autopilot (no browser): the racing-line driver takes Juno Kestrel's kart
from the back of the grid through 3 laps and across the finish line — 46.9 s,
score 3300, 10 pickups, shortcut taken. That is what "PROVED PLAYABLE" in the
footer means. Command: `node /tmp/prove-kart.mjs` (copies `game/src` to `.mjs`
for Node's ESM loader; the shipped files are unchanged).
