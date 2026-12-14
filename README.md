<p align="center"><img src="docs/logo/a-lockup.svg" alt="Poke Agent Arena logo: a terminal prompt chevron forming a sword hilt, its blade striking a red horned boss, with a blinking cursor, next to the words POKE AGENT ARENA" width="560"></p>

<p align="center"><a href="README.vi.md">Tiếng Việt</a> · <b>English</b></p>

**Turn Claude Code into a pixel-art 3D Pokémon boss fight: tokens are damage, subagents are Pokémon.**

<p align="center"><img src="docs/images/hero.gif" alt="Demo: subagents are summoned, use skills and a Charge attack, the boss is defeated and the next boss appears" width="720"></p>

> **A personal, non-commercial fan project, still in development** (not yet tested on real Windows). Not affiliated with Nintendo, Game Freak, The Pokémon Company or Anthropic. Pokémon sprites and portraits are the work of the [PMD SpriteCollab](https://github.com/PMDCollab/SpriteCollab) artists (CC BY-NC 4.0, non-commercial use only); **the GIF and screenshots in this repository also show those sprites**. See [Credits and copyright](#credits-and-copyright).

The main agent is a Pokémon that is always on the field. Every subagent you call adds another Pokémon to the fight. The tokens you spend become damage, the prompts you type become XP.

## What maps to what

| In Claude Code | In the game |
|---|---|
| A prompt you type | XP (main agent +1, each subagent type +0.2) and 10% healing |
| Tokens of each assistant message | Damage to the boss (square root per message) |
| A subagent appears | A new Pokémon joins the field (each agent type is tied to a Pokémon) |
| A subagent finishes | Charge attack: an extra 30% of all damage it dealt in that task |
| Tool use (read, edit files, run commands) | The Pokémon's skills; every 6 tool calls the boss strikes once |
| A tool error | That Pokémon gets hit back by the boss |

## Install and run

Needs [Node.js](https://nodejs.org) 22 or newer, and Claude Code running on the same machine.

```bash
git clone https://github.com/nguyen1oc/poke-agent-arena.git
cd poke-agent-arena
```

| OS | Start the game |
|---|---|
| Linux | `bash poke-arena.sh` |
| Windows | Double-click `poke-arena.bat` |

The first run needs internet and takes a few minutes, because the script installs the dependencies and then downloads the Pokémon images. Close the game window or press Ctrl+C to quit.

The game runs in an Electron window. If Electron cannot start, the script opens a separate Chrome or Edge window with a local server that shuts down together with the window.

## Getting started

The game is available in English and Vietnamese. It starts in Vietnamese if your system language is Vietnamese and in English otherwise; the **VI | EN** button in the toolbar (and in the Pokémon picker) switches instantly without reloading, and your choice is remembered. Pokémon and skill names always stay in English. Launcher and server messages in the terminal follow your system language too (set `ARENA_LANG=en` or `ARENA_LANG=vi` to force one).

2. **Every agent gets a random Pokémon automatically, from the start.** There is no picker, no waiting and no limit on how many subagents this applies to:
   - The main agent gets a random Pokémon too (the same way as every subagent type, so there is no fixed starter). The first time the game sees an agent type (live, or while catching up on past work), it gives that type a random Pokémon line, preferring lines nobody uses yet. The result is remembered, so the same type keeps the same Pokémon afterwards. The pick is a fixed hash of the agent type and your start time, so replaying missed work gives exactly the same result as watching it live. Saves that already have a Pokémon for the main agent, and anything you chose yourself, are kept.
   - XP is credited immediately to the (agent, Pokémon) pair, also during the replay of missed work. Progress from older saves that was held while waiting for a pick is moved into the assigned Pokémon, nothing is lost.
   - **No duplicate Pokémon for same-type subagents:** when several subagents of the same type are on the field at once (from one session or several), each one is a different Pokémon. The first uses the type's remembered Pokémon; each further one automatically gets another line that nobody on the field uses (the main agent included), without changing the remembered choice. Only when every line of the pool is in use can a line repeat. A subagent keeps its Pokémon until it leaves, also after a restart or in the replay.
   - **To choose yourself:** the **Pokémon** button at the top (it also lists agents found on this machine). Your choice is saved and never re-randomised, even if the main agent or another type already has that Pokémon.

### While the game is closed

When you reopen the game, the work Claude Code did while you were away is **replayed on screen** instead of being added silently:

- Every prompt, hit, subagent, boss defeat, level-up and evolution runs through the same rules as live play, in time order across sessions. HP, XP and the boss start from the saved values.
- Idle gaps are compressed. The replay lasts about 10 to 60 seconds depending on how much work there is, never more than 60 seconds. Very large amounts of work are merged per prompt or per agent, and the oldest part is fast-forwarded without drawing, but you always see boss defeats, evolutions and the final boss state.
- The **Battle while you were away** banner has a progress bar, x1, x2 and x4 speed buttons and **Skip** (applies the rest immediately, with identical results). At the end a summary box shows prompts, tokens, damage, bosses defeated, XP per Pokémon, level-ups and evolutions; click it or wait 10 seconds to close it.
- During the replay the boss still attacks for show, but **nobody faints and nobody loses XP**; when it ends every Pokémon is at full HP. Charge attacks still count.
- New work that happens during the replay is queued and played afterwards in order. Opening several windows or reloading the page does not replay twice. If you close the game mid-replay, the next launch continues with what remains, with nothing lost and nothing counted twice.
- Nothing is replayed when you only missed a few events, and history from before your first **Start** is never replayed. Turn it off with `ARENA_REPLAY=0` (the game then adds the work silently). The numbers are in `REPLAY` in `src/shared/config.ts`.
- The **Replay** button in Demo runs it with fake data.

To try it first, press **Demo**; the demo never touches your real XP.

**Controls:** drag to rotate, scroll to zoom, arrow keys to rotate and tilt the camera.

### Sound and music

Sound effects are always generated 8-bit audio. Background music has three modes (battle, elite boss, calm); each can be set separately in the **Sound** panel (button in the toolbar): **Default**, **8-bit** (generated, works offline) or **Your music**. The panel shows the name of the track playing.

- **Default:** three CC0 tracks from OpenGameArt, downloaded once into `public/music` when you run `./poke-arena.sh` or `npm run music` (not stored in the repo). Offline or on a failed download the game falls back to 8-bit music. The download is checked with SHA-256 and a size limit.
- **Your music:** create a `music/` folder next to `package.json` and put files named `battle`, `elite` and `calm` in it with the extension `.ogg`, `.mp3` or `.wav` (for example `music/battle.mp3`). Only these three names are read, up to 40 MB each, and nothing is uploaded anywhere. Tracks are levelled to the same loudness as the defaults and crossfade between modes.
- Only put music in `music/` that you have the right to use (your own, licensed, or royalty-free). The project does not provide or link to music ripped from games.
- Music volume, effects volume and mute (the M key) apply to all three sources.

## Screenshots

Taken in Demo mode with the English interface (fake data, your real XP is untouched). Sprites belong to the PMD SpriteCollab artists, see [Credits](#credits-and-copyright).

| | |
|---|---|
| ![A boss fight with six Pokémon: the main agent and five subagents attack Articuno](docs/images/battle-team.png) | ![The Pokémon picker for each agent type, with the evolution line and skills](docs/images/picker.png) |
| Six agents fighting one boss. | Choosing a Pokémon for each agent type. |
| ![The elite boss Mewtwo with a large HP bar and an ELITE tag](docs/images/elite-boss.png) | ![The summary box for the battle while you were away: prompts, tokens, damage, bosses defeated, XP per Pokémon](docs/images/replay-summary.png) |
| An elite boss hits the whole team. | Summary of the work done while you were away. |

## How it works (rules)

### Skills

| | Main agent | Subagent |
|---|---|---|
| Skill 1 | Use a tool | Read, search |
| Skill 2 | Call a subagent | Edit files, run commands |
| Skill 3 | End the turn | Finish the task, then leave the field |

### Damage

```
T_msg    = output + 0.25 × (input + cache_write)     # of ONE assistant message
D_msg    = 100 × √(T_msg / 1000)                      # square root per message
D_prompt = sum of D_msg of the whole team in that prompt
```

- Tokens re-read from cache do not count, otherwise longer chats would hit harder.
- A message with the same id that grows (streaming) only adds the increase `D_new − D_old`, so restarting never counts twice.
- Each level adds 0.75% damage, up to 60%.
- **Continuous hits:** each message immediately lands 40% as a skill hit (showing its tokens); the other 60% is small basic hits from the same Pokémon, one every 1.75 seconds (2 to 6 hits depending on size). A new message that arrives before the previous one is finished queues up and is fired faster. When the turn ends, the subagent finishes or leaves the field, the remainder is merged into the final hit. The total damage per message never changes; the number shown only lists tokens on the skill hit, and basic hits stack as "x4".
- **Charge:** when a subagent finishes, it deals an extra 30% of the total damage it dealt in the task (plus its unfired basic hits).
- Overkill damage carries over to the next boss (at most 3 bosses in one hit, the rest is dropped).

### The Pokémon pool

The pool has every evolution family of Generation 1-4 (national dex 1-493) except legendary and mythical Pokémon, which only appear as bosses: 13 hand-written lines (the starters and Gastly) plus the rest, generated from PokeAPI data into `src/shared/pool.generated.ts`. A line has 1 to 3 forms, including baby Pokémon (Pichu, Togepi...) and Pokémon that do not evolve. For branching families the main line follows the branch with the lowest dex number (Eevee to Vaporeon, Poliwag to Poliwrath), and every other branch is a line of its own (Jolteon, Politoed...), so no Pokémon appears twice. Skills come from the real level-up moves of each form (Platinum learnsets), mapped to an element and an effect; Pokémon without damaging level-up moves (Ditto, Wobbuffet, Unown...) use Tackle, Body Slam and Hyper Beam. The picker has a search box and generation and type filters.

### XP and evolution

| Event | XP |
|---|---|
| You type a prompt | Main agent +1, each subagent type +0.2 |
| You call a subagent | That type +5 |

- XP needed for level L is `L³ / 40`, rounded up. Maximum level is **80**.
- Evolution depends on the line: three-stage lines evolve at **Lv16** and **Lv36**, two-stage lines evolve once at **Lv26** (`XP.evolveLevelTwoForms` in `src/shared/config.ts`), single-stage lines never evolve.
- Each agent-and-Pokémon pair has its own XP: switching Pokémon starts at Lv1, and switching back restores the old XP.

### Boss

20 legendary Pokémon, from Articuno to Arceus, then looping forever. Boss `n` HP = `M × min(50, 20 × 1.03^(n−1)) × (2 if n is divisible by 5)`, where M is the median `D_prompt` of the last 50 prompts (same new formula). HP does not come from Pokémon base stats. Boss 1 is about 20 × M.

- Every 6 tool uses the boss strikes once, preferring the Pokémon that dealt the most damage. If you rest, the boss rests too.
- A failed tool makes that Pokémon take a counter-hit immediately.
- Big bosses hit the whole team.
- **The boss faces the main agent's Pokémon.** While the main agent is down it turns to the densest group of living Pokémon, and turns back when the main agent gets up (if nobody is alive it keeps its last direction). It uses the sprite's 8 directions, worked out on screen so it stays correct when you rotate the camera, turns smoothly with some hysteresis (no flicker between two directions) and never turns in the middle of an attack. Attacks still fly to their real target; Pokémon always face the boss.
- Armor breaks after `ceil(1.5 × HP factor)` prompts on the same boss (boss 1: 30; big bosses include the factor 2). From then on the boss takes double damage. The armor bar groups segments when needed to always fit and shows `n/limit`.
- A dead boss takes no more damage and does not hit back, even attacks already in flight. Events of the next boss wait until it appears, and are compressed if there are too many; the death scene takes at most about 1.5 seconds to start and 3 seconds for the next boss to stand.

### HP, fainting and reviving

- Heal 10% per prompt, 30% when a boss is defeated.
- **Fainting:** that Pokémon pair loses 3 XP, but never drops below the start of its current level (no level or evolution is lost). The fainted Pokémon lies down for 5 seconds (server clock), then gets up with 50% HP, is invulnerable for 2 seconds, and releases its stored damage as one hit. A `-3 XP` number (the actual loss, hidden when 0) and a 5-4-3-2-1 countdown appear above it.
- While down, it does nothing: no skills, no basic hits, no projectiles, no effects. Token hits still count but are halved and go into storage; unfired basic hits also go into storage. The real agent keeps working normally.
- A subagent that finishes while down fires its last hit (storage + Charge) and leaves; if it finishes before fainting, its storage merges into the final hit.
- If the whole team faints, the boss heals 15% (once), does not attack and its hit counter stands still; everyone gets up together after 5 seconds. Each Pokémon loses XP only once, when it faints.
- Restarting while the main agent is down: it keeps lying for the remaining time and XP is not deducted again. During the replay of missed work, nobody faints.

## Privacy

The game reads Claude Code's history on your machine and never modifies the `.claude` folder. The interface only receives IDs, agent types, tool types, token counts and times, never prompt text, commands or files. No data leaves your machine.

## Customise

Pokémon, skills, bosses, colours and every number live in [`src/shared/config.ts`](src/shared/config.ts). Edit it and reopen the game.

| Environment variable | Default | Meaning |
|---|---|---|
| `ARENA_CLAUDE_DIR` | `CLAUDE_CONFIG_DIR` if set, otherwise `~/.claude` | Claude Code data folder |
| `ARENA_STATE_FILE` | `data/state.json` | Progress file |
| `ARENA_SOURCES` | auto-detect | Extra work sources, comma separated (see below). Unset: every source that is detected is switched on. Set: only the listed ones (`claude` alone means none; Claude Code is always read) |

### Work sources

The game reads work through *sources* behind one small interface (`server/sources/types.ts`). Claude Code transcripts are built in and unchanged. Other coding agents can be added as sources: a source only reports ids, agent names, times, token counts and tool outcomes (never message text, commands or paths), and the game treats it like Claude Code work.

- Agents from a source are named `<source id>:<name>` and shown with the source's label (for example "Label · tester"); they follow the same summon, unique-Pokémon, XP and Charge rules as Claude subagents. Tokens are damage, user messages are prompts.
- Only work after your first **Start** counts. Progress is saved per source, so a restart never counts anything twice, and work done while the game was closed is replayed, merged by time.
- If a source cannot be read, the Session panel says so and the game retries; it never crashes.
- Adapters that are specific to one machine go in `server/sources/local/` (git-ignored). Each file exports `source: SourceFactory`; the desktop build packs them too.

If Claude Code runs in WSL while the game runs on Windows, create `arena.config.json` in the game folder:

```json
{ "claudeDir": "\\\\wsl$\\Ubuntu\\home\\YOUR_NAME\\.claude" }
```

**Start over from Lv1:** quit the game and delete `data/state.json`. Progress is per machine: do not copy `data/state.json` to another machine (transcript paths differ, so everything would be counted again).

## For developers

```bash
npm ci               # exact versions from package-lock.json (or npm install)
npm test             # tests
npm run typecheck    # type check
npm run assets       # download the Pokémon images (every Pokémon in the pool, from the pinned SpriteCollab commit)
npm run pool         # regenerate src/shared/pool.generated.ts from PokeAPI data (only needed to change the pool rules)
npm run dev          # run the web build; prints a URL with a one-time code, open exactly that URL
npm run credits      # rebuild CREDITS.md from the existing credits.txt (no image download)
```

The web build (`npm run dev`, the fallback window) protects its data and command channels with a random per-run token: the printed URL carries `?k=<one-time code>`, the server exchanges it for an HttpOnly + SameSite=Strict session cookie and redirects to the main page. Without the cookie the WebSocket, `/api/cmd` and `/user-music` are refused; cross-site requests are refused too. Demo mode (`?demo=1`) needs no server. Sprites are downloaded from a pinned SpriteCollab commit (`scripts/spritecollab.mjs`).

| Folder | Contents |
|---|---|
| `src/shared` | Game rules and configuration |
| `src/client` | 3D scene and interface |
| `server` | Reads Claude Code history, saves progress |
| `electron` | The app window |
| `scripts` | Launching the game, downloading images |
| `tests` | Tests |

The game relies on Claude Code's internal history format, so a Claude Code update may break the data reading.

## Changelog

### 2026-12-14
- **Work sources:** the transcript reader now sits behind a generic source interface, so other coding agents can be added next to Claude Code. See "Work sources".
- **Random Pokémon for every agent:** every agent, the main agent included, gets a random Pokémon from the start, kept the same for each agent type afterwards. There is no pick prompt, no waiting and no limit on subagents. XP from catch-up work counts at once, old held XP moves into the assigned Pokémon, and a choice made with the **Pokémon** button is kept and never re-randomised. The Poké Ball capsule no longer appears.
- **Bigger pool:** every Gen 1-4 evolution family is now in the pool, 229 lines in all (legendaries and mythicals stay bosses only). A line has 1-3 forms: 3 forms evolve at Lv16 and Lv36, 2 forms evolve once at Lv26, single forms do not evolve. Branching families are split into separate lines, moves come from real Gen 4 Platinum level-up learnsets, new Bug type, sprites load on demand, Johto and Hoenn starter base stats are now real.
- **Picker:** the Pokémon picker has a name search, generation and type filters, and a scrollable grid with thin, transparent scrollbars.

### 2026-12-11 (second update)
- **English and Vietnamese:** a **VI | EN** button in the toolbar and in the Pokémon picker; it switches instantly, is remembered, and defaults to your system language. Every visible text, number and date format, the window title, the `lang` attribute, server notices (sent as codes, not sentences), the launcher and the terminal messages follow the language. A test checks that both dictionaries match and that no Vietnamese text is left in the interface code.
- New logo (a prompt chevron as a sword hilt striking a horned boss) used in the READMEs, the social preview, the favicon and the app icon.
- The boss now faces the main agent's Pokémon (or the densest living group while the main agent is down), turning smoothly and never mid-attack.
- Subagents of the same type on the field at the same time are always different Pokémon; the remembered choice is not changed.
- New screenshots and GIF in English.

### 2026-12-11
- After you were away, the work done is replayed as a short battle (60 seconds at most) with a progress bar, x1/x2/x4 and a Skip button.
- A summary box at the end: prompts, tokens, damage, bosses defeated, XP per Pokémon, level-ups, evolutions.
- Nobody faints or loses XP during the replay; subagents without a Pokémon are asked once per type after it ends.
- Closing the game mid-replay resumes exactly where it stopped, with nothing lost or counted twice.
- A Replay button in Demo to try it.
- Rapid hits no longer hide the boss; banners no longer pile up over the summary box.
- Bilingual README with screenshots, a GIF and a logo.
- Tighter security: only the window the game opens can control it, saved files are more private, and the credits list full names.

### 2026-12-10
- The Graphics and Session pickers open as pixel-style popups instead of the browser's list.
- New HP plates above each Pokémon: name, level, type, a three-tone HP bar, sleeping and invulnerable states.
- A tidier Demo button with thinner borders and a single control.
- Boss HP and armor follow your prompt count; losing the connection or being cut off midway no longer loses progress.
- Background music and pixel sound effects, with separate volume controls.
- The layout adapts to the window size, the log is easier to read, and the boss HP bar shrinks smoothly.

## Credits and copyright

- **Non-commercial.** This is a fan project: not for sale and not for commercial use, including the GIF, screenshots and logo in this repository.
- Sprites and portraits: [PMD SpriteCollab](https://github.com/PMDCollab/SpriteCollab), CC BY-NC 4.0, non-commercial use only. Artists: [`CREDITS.md`](CREDITS.md). The original sprite files are not in the repo; the GIF and screenshots in `docs/images/` do show these sprites and fall under the same CC BY-NC 4.0 terms.
- Default music (CC0, OpenGameArt): details in [`CREDITS.md`](CREDITS.md). Not stored in the repo.
- Pokémon stats: [PokeAPI](https://pokeapi.co).
- Font: [VT323](https://fonts.google.com/specimen/VT323).
- Logo in `docs/logo/`: drawn from scratch on a pixel grid for this project, with no Pokémon artwork, Poké Ball or Claude/Anthropic logo.

Pokémon belongs to Nintendo, Game Freak and The Pokémon Company. This project is not affiliated with these companies.
