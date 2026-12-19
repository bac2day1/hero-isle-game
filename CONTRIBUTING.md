# Contributing to Hero Isle

**Playtest feedback:** [open an issue](https://github.com/bac2day1/hero-isle-game/issues/new/choose) with your mode, difficulty, squad size and the moment something went wrong. For a suspected security problem, [report privately](SECURITY.md) instead.

**Code changes**

1. Fork the repository, clone your fork and create a branch. Use Node.js 24 and `npm ci --ignore-scripts`. Copy `.env.example` to `.env` to disable automatic updates while developing.
2. Run `npm start` and [try the game](http://localhost:8095/play.html). For shared rules, check both solo and dedicated play.
3. Keep changes focused. Add a regression test for changed behavior where practical and run `npm test`.
4. Explain the player impact and verification in your pull request. Include a screenshot for visual changes; omit private information, player data and secrets.

Submit only code you can license under [AGPL-3.0-or-later](README.md#license). For media or third-party code, provide the source, license and required credits in [the notices](THIRD_PARTY_NOTICES.md).

Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Keep the art library local

- Keep the original collection **outside this checkout**. `KAYKIT_LIB` points the optional import tools there. The catalog and pitch previews (`atlas-img/`, `img/`) are ignored and not served by the game.
- Add only artwork required by the game or a shipped lab. Check the pack and tier, record the source and terms, and add the names to [the game art list](server/game-art.mjs). Include the matching buffers and textures.
- Stage only the reviewed files by exact path. New models are ignored by default, so use `git add -f -- <exact-file>` for each approved addition. Run `node tools/check-game-art.mjs` **before pushing**. CI checks the same list after a push; it cannot undo publication.
- Browsers can save files they load, including same-name overrides in `assets/custom/`. Never place private assets there. Don't distribute a ZIP of your working directory.
