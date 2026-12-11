# Skyline Drop

[![Deploy](https://github.com/shmoula/skyline-drop/actions/workflows/deploy.yml/badge.svg)](https://github.com/shmoula/skyline-drop/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Play in browser](https://img.shields.io/badge/play-in%20your%20browser-brightgreen)](https://shmoula.github.io/skyline-drop/)

A one-button pixel-art city bomber for desktop and phone browsers. Your plane
flies by itself and drops one row lower every time it crosses the screen. Press
to drop a bomb, flatten the city before you fly into it, and land. Then build
your own skyline and dare your friends to beat it.

**[▶ Play it now](https://shmoula.github.io/skyline-drop/)** — no install, no sign-up.

<p align="center">
  <img src="docs/images/gameplay-classic.png" alt="Classic skin: the plane flies over a skyline of towers and landmarks" width="48%">
  <img src="docs/images/gameplay-knit.png" alt="Knit skin: green-on-black Kremlin and St. Basil's under attack" width="48%">
</p>
<p align="center">
  <img src="docs/images/editor.png" alt="City editor with stamp palette: clock tower, cathedral, refinery, power plant, data center, fortress, Kremlin" width="80%">
</p>

## Features

- **One button.** Space, Enter, a click or a tap — that's the whole control scheme.
- **Endless campaign.** Every city is taller and denser than the last, mixing
  building families with landmarks such as clock towers, cathedrals,
  fortresses and the Kremlin.
- **City editor.** Draw, paint and stamp your own skyline, then test-fly it.
- **Share links with a score to beat.** A city can only be shared after you have
  cleared it, and the whole city travels inside the link — no server, no account.
- **Skins.** Swap the whole look with `?skin=<name>`; `classic` and the
  green-on-black `knit` ship in the box, and you can make your own.
- **Works on phones.** Plays full screen in landscape (on iPhone, add it to the
  Home Screen first), with a touch-friendly portrait editor and the native share sheet.

## Quick start

Requires Node.js 22.12+, 24 or 26+.

```bash
npm install
npm run dev      # play at http://localhost:5173
npm test         # game-rule and skin tests
npm run build    # static site in dist/
```

## Documentation

- [City editor and share links](docs/city-editor.md) — tools, scoring and the link format
- [Making a skin](docs/skins.md) — image sizes, `skin.json`, pixel charts and the QA gate

## Built with

TypeScript and the HTML canvas, bundled with [Vite](https://vite.dev/) and
tested with [Vitest](https://vitest.dev/). No runtime dependencies.

## Deployment

Pushing to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):
tests, build, and publish `dist/` to GitHub Pages. In a fresh fork, first enable
Pages and pick **GitHub Actions** as the source under **Settings → Pages**. The
build uses relative paths, so it works from any sub-path.

## Contributing

Bug reports, ideas, new landmarks and new skins are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md) to get started, and please follow the
[code of conduct](CODE_OF_CONDUCT.md).

## License

Code: [MIT](LICENSE). Skins carry their own licence in their `CREDITS.md`; the
bundled `classic` and `knit` skins are CC0.
