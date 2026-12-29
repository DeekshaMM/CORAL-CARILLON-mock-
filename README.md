# CORAL CARILLON

A 2D HTML5 Canvas underwater musical puzzle-platformer built with vanilla HTML, CSS, and JavaScript (Web Audio API).

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Walk | `A` / `D` or `←` / `→` |
| Jump | `W`, `↑`, or `Space` |
| Balance Crystal Beam | `Q` (tilt left) / `E` (tilt right) |
| Ring Bells | Jump into them or click/tap directly |
| Switch Levels | `1` (Coral Awakening), `2` (Tidal Resonance), `3` (Abyssal Symphony) |
| Replay / Reset | `R` |

## Development Phases (1–13)

1. **Phase 1 — Core Setup:** 2D HTML5 Canvas game screen, player character, and underwater background (`0282a6d`).
2. **Phase 2 — Physics & Collisions:** Walking, jumping, underwater gravity, coyote time, jump buffering, and seabed/platform collisions (`636ac5e`).
3. **Phase 3 — Environment:** Glowing coral reefs (branching, tube, fan), swaying kelp with leaf blades, seagrass tufts, sea anemones, rising bubbles, caustics, and bioluminescent motes (`2258d98`).
4. **Phase 4 — Bell System:** Interactive tuned carillon bells using Web Audio API chimes, pendulum swing physics, sound-wave rings, and floating notes (`0a10b60`).
5. **Phase 5 — Chord Puzzle:** Bell sequence puzzle and unlockable Acoustic Gate (`056170e`).
6. **Phase 6 — Level 1 (Coral Awakening):** Simple reef environment with two tuned bells (`C5 → G5`) and basic puzzle (`360c904`).
7. **Phase 7 — Level 1 Challenges:** Crystal balancing beam, combined Acoustic Gate unlock condition, and level completion banner (`aed5530`).
8. **Phase 8 — Level 2 (Tidal Resonance):** Deeper reefs, stepped platforms, timed tidal geysers, and collision detection (`af49280`).
9. **Phase 9 — Calcifying Tide Barriers:** Moving barriers (vertical, horizontal, pulse) with warning animations, timed safe passages, and drifting mineral flakes (`bc2de5c`).
10. **Phase 10 — Crystal Balancing:** Manual `Q`/`E` balance controls and live stability meter (`f6e86d6`).
11. **Phase 11 — Level 2 Challenges:** Combined 3-bell chord (`D5 → G5 → A5`), moving calcifying barriers, and crystal balancing (`ba8228b`).
12. **Phase 12 — Level 3 (Abyssal Symphony):** Dark abyssal underwater environment with giant glowing corals and 4-bell puzzle (`C5 → E5 → G5 → A5`) (`35aebfc`).
13. **Phase 13 — Advanced Bells:** Connected harmonic bell network with glowing filaments and sympathetic fifth (`1.5×`) overtone echoes (`5d51c1d`).

## How to Run

Open `index.html` in any modern web browser. No build tools or external dependencies are required.
