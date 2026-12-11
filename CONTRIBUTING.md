# Contributing to Skyline Drop

Thanks for helping out! Bug reports, ideas, new landmarks and new skins are all welcome.

## Reporting bugs and ideas

Open an [issue](https://github.com/shmoula/skyline-drop/issues/new/choose) and
pick the matching template. For a bug, say which browser and device you used,
and include the share link if the problem happens in a particular city.

## Development setup

Requires Node.js 22.12 or later on the 22 line, 24, or 26 and newer (what Vite and Vitest support).

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # game-rule and skin tests
npm run build    # type-check and build dist/
```

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Keep each pull request to one change, and add or update tests in `tests/`
   for game-rule changes.
3. Make sure `npm test` and `npm run build` pass. If you touched a skin, run
   `npm run skin:qa -- <skin>` too.
4. Use a [Conventional Commits](https://www.conventionalcommits.org/) title,
   for example `feat(city): add a lighthouse stamp`.

Share links must keep working: a change to plane speed, bomb speed, plane
width or scoring needs a new rules version, not an edit of the current one
(see [docs/city-editor.md](docs/city-editor.md)).

## Contributing a skin

See [docs/skins.md](docs/skins.md). Every skin needs a `CREDITS.md` that states
its licence and the tools used to make it.

## Code of conduct

This project follows the [code of conduct](CODE_OF_CONDUCT.md). By taking part
you agree to uphold it.
