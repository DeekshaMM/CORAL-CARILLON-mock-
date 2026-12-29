# CORAL CARILLON

A 2D HTML5 Canvas underwater musical puzzle-platformer built with vanilla HTML, CSS, and JavaScript (Web Audio API).

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Walk | `A` / `D` or `←` / `→` |
| Jump | `W`, `↑`, or `Space` |
| Balance Crystal Beam | `Q` (tilt left) / `E` (tilt right) |
| Ring Bells | Jump into them or click/tap directly |
| Pause / Resume | `P` or `Esc` |
| Mute / Unmute Music | `M` |
| Switch Levels | `1` (Coral Awakening), `2` (Tidal Resonance), `3` (Abyssal Symphony) |
| Next Level (when complete) | `Enter` or `N` |
| Replay / Reset | `R` |

## Development Phases (1–20)

1. **Phase 1 — Core Setup:** 2D HTML5 Canvas game screen, player character, and underwater background.
2. **Phase 2 — Physics & Collisions:** Walking, jumping, underwater gravity, coyote time, jump buffering, and seabed/platform collisions.
3. **Phase 3 — Environment:** Glowing coral reefs, swaying kelp with leaf blades, seagrass tufts, sea anemones, rising bubbles, caustics, and bioluminescent motes.
4. **Phase 4 — Bell System:** Interactive tuned carillon bells using Web Audio API chimes, pendulum swing physics, sound-wave rings, and floating notes.
5. **Phase 5 — Chord Puzzle:** Bell sequence puzzle and unlockable Acoustic Gate.
6. **Phase 6 — Level 1 (Coral Awakening):** Simple reef environment with two tuned bells (`C5 → G5`) and basic puzzle.
7. **Phase 7 — Level 1 Challenges:** Crystal balancing beam, combined Acoustic Gate unlock condition, and level completion banner.
8. **Phase 8 — Level 2 (Tidal Resonance):** Deeper reefs, stepped platforms, timed tidal geysers, and collision detection.
9. **Phase 9 — Calcifying Tide Barriers:** Moving barriers (vertical, horizontal, pulse) with warning animations, timed safe passages, and drifting mineral flakes.
10. **Phase 10 — Crystal Balancing:** Manual `Q`/`E` balance controls and live stability meter.
11. **Phase 11 — Level 2 Challenges:** Combined 3-bell chord (`D5 → G5 → A5`), moving calcifying barriers, and crystal balancing.
12. **Phase 12 — Level 3 (Abyssal Symphony):** Dark abyssal underwater environment with giant glowing corals and 4-bell puzzle (`C5 → E5 → G5 → A5`).
13. **Phase 13 — Advanced Bells:** Connected harmonic bell network with glowing filaments and sympathetic fifth (`1.5×`) overtone echoes.
14. **Phase 14 — Ocean Challenges:** Powerful underwater current, moving platforms, and active barriers in Level 3.
15. **Phase 15 — Final Balancing:** Sensitive final crystal beam with abyssal wave tremors and tighter stability tolerance.
16. **Phase 16 — Final Gate:** Giant final Acoustic Gate and dynamic 2/3/4-note chord HUD.
17. **Phase 17 — Level Progression:** `localStorage`-persisted level unlocking and coral checkpoint beacons.
18. **Phase 18 — Sound Effects:** Synthesized Web Audio ambient background music pad, mute toggle (`M`), and audio status HUD.
19. **Phase 19 — Game Interface:** Glassmorphic Main Menu, Level Selection, Pause, Restart, and Victory screens.
20. **Phase 20 — Final Testing:** Static audit, bug verification, and final release documentation.

## How to Run

Open `index.html` in any modern web browser. No build tools or external dependencies are required.
