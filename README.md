# 💞 Mission: Us

A playful two-way couple's mission app for Harry and Sam (formerly *Mission: Sam*). Both partners send each other missions, complete them to earn points, level up, collect badges and spend points in their own rewards shop. A couple balance seesaw shows who has done more, and who is more romantic.

- Installable PWA (iPhone Safari → Add to Home Screen, Android Chrome → Install app)
- 264 missions (147 for Sam, 117 for Harry) · 92 rewards · 62 achievements · streaks, levels, timeline
- Optional, opt-in 18+ Spicy 🌶️ mode (flirty only; blurred until accepted; passing has no penalty)
- No backend and no accounts: data lives in `localStorage` on each phone, and the phones sync through share links
- Migrates v1.0.0 (Mission: Sam) data automatically
- Plain HTML/CSS/JS. No build step.

Live: https://harrypmoxon-design.github.io/moxons-mission-quest/

See [`docs/Mission-Us-Help.md`](docs/Mission-Us-Help.md) for install and usage. The repo contains only the app and default content, no personal data.

## Run locally
`python3 -m http.server 8000` then open http://localhost:8000/

## Tests
`tests/` has the Puppeteer suites (`e2e11.js`, `mig1.js`, `mig2.js`); see `TEST-RESULTS-v1.1.0-*.txt`.
