# Carom

A neon top-down paddle duel that runs entirely in the browser.

Two paddles face each other across a dark field while a ball ricochets between them, off walls, and off a pair of fixed obstacles. Score by getting the ball past your opponent's paddle. Swipe your paddle at the moment of contact to curve the ball's flight with spin.

## Features

- **Spin mechanic** — paddle motion at contact curves the ball's trajectory
- **Fixed obstacles** — two mid-field obstacles create bank-shot opportunities
- **Solo mode** — play against a competent AI opponent
- **Versus mode** — local two-player on a shared keyboard
- **Neon visuals** — glowing paddles, ball trails, and a dark charcoal field
- **Synthesized audio** — Web Audio API blips, no asset files
- **Debug API** — `window.__carom` for automation, inspection, and debugging

## Install

```bash
npm ci
```

## Development

```bash
npm run dev
```

## Production build

```bash
npm run build
```

This produces a static site in `dist/` that can be served by any static file server.

## Controls

| Action         | Keys                  |
| -------------- | --------------------- |
| Player 1 move  | `W` / `S` or `Up` / `Down` |
| Player 2 move  | `Up` / `Down` (Versus only) |
| Pause          | `Esc` / `P`           |
| Mute           | `M`                   |
| Debug overlay  | `` ` `` (backtick)    |

## Game rules

- First to 11 points wins (must lead by 2)
- Ball serves after a 1-second countdown
- Spin decays exponentially over time
- Wall and obstacle bounces preserve speed and spin
- Paddle hits increase ball speed by 4% (capped at 980 px/s)

## Debug API

The game exposes `window.__carom` with operations for stepping the simulation, setting game state, injecting input, and reading snapshots. See the source for full API documentation.
