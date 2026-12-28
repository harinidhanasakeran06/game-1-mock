# G0069: Bridge Racer

A fast-paced 2D HTML5 Canvas racing game set across elevated coastal suspension bridges. Deploy temporary bridges ahead of gaps, manage your speed and boost, and race to the finish deck across two playable levels.

## How to Play

Open `index.html` in any modern web browser (no build step or server required).

## Controls

| Key | Action |
| --- | --- |
| `W` / `D` / `↑` / `→` | Accelerate |
| `S` / `↓` | Brake |
| `A` / `←` | Brake / Reverse |
| `Space` | Nitro Boost |
| `E` / `B` | Trigger nearest bridge |
| `1`–`7` | Trigger specific bridge by number |
| `P` / `Esc` | Pause / Resume |
| `R` | Reset / Restart level |
| `N` | Next level (after clearing Level 1) |
| `L` | Switch between Level 1 and Level 2 |
| `Enter` | Start race / Retry |

Clicking the track minimap peeks ahead at any section of the course until you resume driving.

## Levels

- **Level 1 – Coastal Warmup**: 6 platforms, 5 bridge gaps, no time limit, generous bridge active timer (`6.5s`).
- **Level 2 – Skyline Rush**: 8 platforms, 7 bridge gaps, 3 moving platforms (vertical & horizontal), tighter bridge timer (`4.5s`), and a `38s` countdown limit.

## Features

- Responsive HTML5 Canvas 2D rendering with parallax sky, clouds, mountains, skyline, and animated water.
- Real-time HUD displaying Level, Time/Countdown, Speed, Score, Distance, and Best Score.
- Active bridge deployment timers, warning beacons, lock sparks, pulse rings, skid marks, and water splashes.
- Complete game states: Title, Playing, Paused, Level Complete (Win), and Water/Timeout Crash (Lose), with instant restart and level switching.
- Sound toggle and fullscreen support.

## Project Files

- `index.html` – Game shell, canvas, HUD markup, and title overlay.
- `style.css` – Responsive layout and HUD/button styling.
- `game.js` – Game loop, physics, level blueprints, bridge mechanics, rendering, and input handling.
