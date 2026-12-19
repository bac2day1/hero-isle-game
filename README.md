# Hero Isle

**A 3D survival tower defense RPG for 1–8 players.** Play in your browser, solo with bots or together on a dedicated server.

[![Hero Isle — Build the maze. Survive the raid. Six heroes confront the Obsidian Colossus on the coast.](assets/screenshots/hero-isle.png)](assets/screenshots/hero-raidboss.png)

<p align="center">
  <a href="#start-a-run"><strong>▶ Start a run</strong></a> ·
  <a href="#the-raid"><strong>Raid guide</strong></a> ·
  <a href="#controls"><strong>Controls</strong></a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="#license">AGPL v3+</a>
</p>

**The horde takes the shortest way in. Give it a longer one.** Wind a path past your towers, then leave the walls behind to hunt the Obsidian Colossus. Can your defenses hold while your best fighters are away?

## One island, two fronts

| 🏰 Hold the base | ⚔️ Lead the expedition |
| --- | --- |
| [![A clearing, river crossings and the fog hiding the rest of the island](assets/screenshots/hero-battle.png)](assets/screenshots/hero-battle.png) | [![The hero roster and Vampire’s ability preview](assets/screenshots/hero-picker.png)](assets/screenshots/hero-picker.png) |
| **Leave a way through.** Slow the front ranks with frost, then fire cannons into the pack. Seal the last route and the horde starts breaking through buildings. | **Draft 13 heroes, no duplicates.** Curse a crowd as the Witch so towers hit harder, root it with the Druid or drain it as the Vampire. Spend perks to specialize. |
| **Spend now or save?** Upgrade an exposed lane or send workers for the metals your next castle tier needs. | **Risk a supply run.** Sweep up XP gems before they fade, open chests and hunt the Bow-Beast for squad loot. |

**The portal challenge:** One hero presses `F` and stands still for **12 seconds**. Everyone else fights off reinforcements and a Warden. Move or fall and the seal breaks.

**Pick your pressure:** Cupcake → Casual → Standard → Heroic → Nightmare. Swift runners punish long gaps between towers. Armored waves reward cannons. A Blood Moon brings faster enemies and double XP gems.

### From a clearing to a fortress

| Stronghold | What changes |
| --- | --- |
| **I · Command Post** | Walls, arrow towers and a hero level cap of **8**. |
| **II · Keep** | Frost, cannon and fire towers. Heroes can reach **12**. |
| **III · Grand Citadel** | Arcane Spires, Sanctuary Shrines and siege weapons. Hero levels are uncapped until extraction. |

For squads of two or more, including bots, the Citadel takes more than materials. Reach **wave 12** with **3–5 standing level 2+ towers**, depending on active lanes. Walls don't count. A lone hero only needs materials.

## The raid

**The Obsidian Colossus** · Four phases · Aim for a **30–45 minute** run. There's no automatic win when the clock runs out.

| Phase | The call |
| --- | --- |
| **01 · Cleave** | Dodge the frontal swing. Remember where the obsidian pillars erupt. |
| **02 · Cataclysm** | Put a pillar between you and the boss. The cover you dodged now saves you. |
| **03 · Runic shield** | Break the shield crystals. Bring at least half the squad together to absorb the meteor. |
| **04 · Molten fury** | Keep moving between rotating lava fissures while you finish the fight. |

> **The boss is down. The beam needs 60 seconds.** Carry the Core to the extraction zone and defend it. Be inside at liftoff to escape, or stay behind for **Death March**: faster rounds, no respawns and a shot at a new survival record. Extracted teammates can spectate.

### Where did the run turn?

| Battle timeline | Hero and tower performance |
| --- | --- |
| [![Example debrief with the Command Post, boss fight and extraction marked on the timeline](assets/screenshots/hero-debrief.png)](assets/screenshots/hero-debrief.png) | [![Example performance chart separating each hero’s contribution from castle towers](assets/screenshots/hero-debrief-power.png)](assets/screenshots/hero-debrief-power.png) |

Line up hero falls with damage to the Post. Did the squad leave too early, or did the towers need another upgrade? Compare damage, healing and kills before the next attempt.

## Start a run

The host needs [Node.js 24](https://nodejs.org/) and Git. Guests need only a modern browser. **No account or API key required.**

```sh
git clone https://github.com/bac2day1/hero-isle-game.git
cd hero-isle-game
npm ci --ignore-scripts
npm start
```

Open **[Play Hero Isle](http://localhost:8095/play.html)** on the host → **Start a Run** → **Solo / With Bots**. Choose your hero and up to seven AI teammates. To practice the finale, [jump straight into the raid demo](http://localhost:8095/play.html?demo=raidboss). Both links need the local server running.

**First minute:** Press `B` to place the Command Post. Deliver **10 wood + 5 stone**, then press `F` at the site. Build an arrow tower beside the approach. Select it and press `U` to upgrade when available.

### Host a LAN party

1. After installing dependencies, **use the LAN launcher instead of `npm start`**. On Windows, run [start-lan.bat](start-lan.bat). On macOS or Linux, run `bash start-lan.sh`.
2. Open [the game](http://localhost:8095/play.html) → **Start a Run → Host Room → LAN**. **Copy Invite** uses the first LAN address the launcher detects. If you have multiple networks, open the game at the correct Wi-Fi address shown by the launcher before copying the invite.
3. Guests open that link, or open the host's LAN address and choose **Join Room** with the four-letter code. Pick different heroes, set bot orders and launch.

> [!IMPORTANT]
> `npm start` defaults to this computer only. LAN launchers listen on all interfaces. **Internet** changes the server rate (120 Hz LAN / 30 Hz Internet); it does not set up secure public hosting. Git checkouts auto-update while idle by default. Copy [.env.example](.env.example) to `.env` before launch to disable updates. See [safe hosting](SECURITY.md#host-safely).

## Controls

| Keys | Action |
| --- | --- |
| `WASD` / click · drag / wheel | Move and auto-attack · orbit / zoom |
| `Q` `E` `R` · `T` | Cast abilities · toggle auto-cast |
| `F` · `G` | Harvest, build, open a chest with empty hands or seal a portal · drop supplies |
| `B` · `U` | Build and check squad materials · upgrade selected tower |
| `P` · `V` · `6`–`0` | Perks · craft gadgets · use gadgets |
| `C` · `L` · `M` | Hire helpers · squad and objectives · island map |
| `F1`–`F5` | Auto, focus selected target, defend, gather, rally |
| `Y` | Recall living AI heroes to your side (two-minute cooldown) |

<details>
<summary><strong>Squad tactics and hero roster</strong></summary>

- **Front line:** Knight, Paladin, Barbarian.
- **Skirmishers:** Ranger, Marksman, Rogue, Ninja.
- **Casters:** Mage, Witch, Necromancer, Spark Mage, Druid, Vampire.
- **Hero bots** explore through fog, open discovered chests and help overwhelmed teammates on Full Auto. You choose where the Post goes. In a player-hosted simulation, use **Squad → Freeze bot spending** to save for an upgrade.
- **Helpers** can gather from discovered deposits, collect XP gems, build, repair, follow or defend. Materials and gadget charges are shared. Gadgets fire where the user stands.

</details>

## Development and playtesting

[![Tests](https://github.com/bac2day1/hero-isle-game/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/bac2day1/hero-isle-game/actions/workflows/test.yml)

Run `npm test` for simulation, pathing, multiplayer, accounts, updater and diagnostics checks. Test servers use temporary data. For manual testing, keep `HERO_ISLE_DATA_DIR` outside all served folders.

<details>
<summary><strong>Local dashboards, performance targets and benchmarks</strong></summary>

With the server running: [Showcase](http://localhost:8095/) · [FX Lab](http://localhost:8095/fx.html) · [Audio studio](http://localhost:8095/sfx-shopping-list.html) · [Debrief lab](http://localhost:8095/showcase-lab.html) · [LAN readiness](http://localhost:8095/lan-readiness.html)

- **4K / 144 FPS is a target, not a guarantee.** Run [Health Check](http://localhost:8095/diag.html) full screen at native 3840 × 2160, Ultra, on a 144 Hz or faster display. Look for 144+ average FPS and 99% of frames within about 6.94 ms in both solo crowd tests. Server tick rate isn't client FPS.
- **Eight-seat test:** follow the [party checklist](http://localhost:8095/party-audit.html). Open [instrumented play](http://localhost:8095/play.html?partyAudit=1) on each PC or append `&partyAudit=1` to the invite. Capture 60 seconds of busy combat on every machine.

```sh
node tools/sim-20min.mjs
node tools/sim-20min.mjs --party --seed 4040
node tools/sim-20min.mjs --party --seed 4040 --trial supplies
node tools/sim-20min.mjs --party --seed 4040 --trial welcome
node tools/calibrate-balance.mjs
```

- **Outpost defense:** `HOLD` means surviving the 20-minute benchmark, not beating the raid. Both sides start with a built Outpost and workers that know the finite deposits. The no-tower control retains its garrison gun. No scouting, dodging, camps, seals or raid fight.
- `--party` compares two eight-seat Standard squads on the same seed. Run the default 120 Hz benchmark on an idle host. `--fast` uses 30 Hz, not LAN timing. Reports go to the ignored `data/` folder.
- `supplies` doubles gathering. `welcome` tests a 600-second ramp, 1.5× gathering and 65% enemy health. Neither changes live play. [Compare results](http://localhost:8095/party-audit.html#balance).
- **Crowd stress:** the final command tests up to 3,000 mobs and 300 active towers.

</details>

<details>
<summary><strong>Project map and server options</strong></summary>

- [client/](client/) — Three.js rendering, crowds, combat, UI, spatial sound and biome ambience.
- [sim/](sim/) — shared simulation, terrain, pathfinding and progression.
- [server/](server/) — dedicated server, multiplayer rooms, accounts and updater.
- [public/](public/), [labs/](labs/), [archive/](archive/) — entry points, experiments and historical showcases.
- [assets/](assets/), [vendor/](vendor/) — game media and bundled libraries.
- [tools/](tools/), [tests/](tests/) — balance simulators and regression checks.

Use `.env` for local overrides: `PORT=8095`, `HOST=127.0.0.1`, `DEDICATED=1` (use `0` only for legacy browser relay). With updates enabled, `AUTO_UPDATE_INTERVAL_MS=60000` sets the interval and `AUTO_UPDATE_BRANCH=main` selects the branch. The updater waits for idle rooms and solo games, skips dirty checkouts and restarts for server, simulation or package changes.

</details>

## License

Copyright © 2026 Hero Isle contributors. Original Hero Isle software is free software under the [GNU Affero General Public License](LICENSE), **version 3 or (at your option) any later version** (`AGPL-3.0-or-later`), without warranty.

If you modify the program and let users interact with it over a network, prominently offer them the corresponding source of your running version at no charge. See [section 13](https://www.gnu.org/licenses/agpl-3.0.html#section13).

**Credits:** KayKit by Kay Lousberg · Music from Suno · Sound effects from ElevenLabs · 3D rendering by Three.js.

The game includes selected artwork, not the KayKit catalog. Art, audio and third-party libraries have [separate terms and credits](THIRD_PARTY_NOTICES.md).

[Contributing](CONTRIBUTING.md) · [Community guidelines](CODE_OF_CONDUCT.md) · [Report a bug](https://github.com/bac2day1/hero-isle-game/issues/new/choose) · [Report a security issue privately](SECURITY.md)
