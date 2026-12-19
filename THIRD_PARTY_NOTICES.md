# Code and media notices

The [AGPL-3.0-or-later grant](README.md#license) covers original Hero Isle software. It does not replace upstream licenses or grant rights to unrelated media.

| Material | Source and terms |
| --- | --- |
| Three.js and add-ons in `vendor/` | [Three.js r187](https://github.com/mrdoob/three.js/tree/r187), Copyright 2010–2026 Three.js Authors. Hero Isle uses Web Crypto for UUIDs in the vendored build. Keep the [MIT notice](vendor/LICENSE) with copies. |
| Node packages | `ws` and `@elevenlabs/elevenlabs-js` (MIT), `dotenv` (BSD-2-Clause). See the [locked versions](package-lock.json) and preserve each package's license when redistributing it. |
| KayKit models, animations and textures | Kay Lousberg, [kaylousberg.com](https://kaylousberg.com/). The license supplied with [The Complete KayKit Collection](https://kaylousberg.itch.io/kaykit-complete) v8 dedicates its content to [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Hero Isle includes [selected files](server/game-art.mjs), not the catalog. This dedication does not cover unrelated custom art. |
| Music in `assets/music/` | Downloaded from [Suno](https://suno.com/). The maintainer confirms permission to include these files in the public game repository. |
| Effects and ambience in `assets/audio/sfx/` | Includes effects generated and downloaded using [ElevenLabs](https://elevenlabs.io/sound-effects) and project recordings. The maintainer confirms permission to include these files, including comparison takes. The SDK license covers software, not recordings. |

Permission to include media in Hero Isle does not by itself grant permission to sell, relicense or distribute it separately. Check the original terms before reusing media, including screenshots and other artwork.
