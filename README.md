# Ghost of Projects Past
*Your unfinished projects miss you.*

A snowy graveyard remembers the promises left in commit history. Each verified repair lights a cottage. Start with Space Explorer, replay the missed collision, then inspect the one-character patch.

[**Try the interactive replay**](https://hugoirfenz.github.io/ghost-of-projects-past/) · [**Watch the 36-second demo**](https://hugoirfenz.github.io/ghost-of-projects-past/watch.html) · [Download MP4](docs/demo.mp4)

[![Ghost of Projects Past — watch the demo](docs/village.jpg)](https://hugoirfenz.github.io/ghost-of-projects-past/watch.html)

The public site replays saved evidence from the private Sprite. Select a project, choose **Replay saved fix**, then **Inspect patch**. No login or API key required.

## Run in a minute

Node.js 22.13+ and Git are the only dependencies for the default mode. From the project root run

```sh
node --test
PORT=4173 ENGINE=rules node server.mjs
```

Open http://127.0.0.1:4173. The local rules engine searches six comparison operators with fictional sample histories. It needs no account and makes no model calls. The bundled standalone Ghost.html replays the actual saved Sprite run. Open it directly or rebuild it with

```sh
node replay.mjs evidence.json Ghost.html
```

## What ran on Fly

The private Sprite ran the Node server and both connector clients. Each project uses a pinned GitHub file and a real commit from a curated teaching repository. **Read history & replay** reproduces the failure. **Bring back to life** sends just the one-line function, commit subject and failing case to GPT-4.1 mini through the OpenAI connector. The app supplies no service credentials. The proposal must match the original declaration except for the comparison operator. Five fixed checks run again before the patch is released. No downloaded code is evaluated by the server.

The three demos improved from 12 to 15 passing checks. We applied each patch separately to a fresh checkout of the teaching files and confirmed the JavaScript exports also passed. The visual scenes illustrate measured outcomes. They are not complete games. Use **Replay both** on a saved project to review it without another inference. Review patch offers the diff and an editable PR draft. Nothing is pushed or merged.

`server.mjs` owns validation, serialization and atomic evidence snapshots. `github.mjs` and `gateway.mjs` restrict upstream reads. `agent.mjs` requests structured proposals and reserves a request slot before sending. `repair.mjs` verifies proposals. The browser renders the village from server results. [LIVE.md](LIVE.md) explains deployment.

## Try the separate Git history search

The workshop demonstrates a repair beyond the three comparison fixtures. It uses Git and Node tests without model access. Create a fresh local teaching repository, then search its history.

```sh
node example/create.mjs lantern-run
node trace.mjs --trusted lantern-run lantern-proof
git -C lantern-run apply --check ../lantern-proof/repair.patch
```

The sleigh skips a doorway in both directions. Undoing the scoring update drops the score from 5/7 to 4/7. Restoring the route calculation instead passes 7/7, keeping the new streak bonus. The workshop panel shows the saved result from this example on a Sprite.

Only run this CLI on trusted local repositories inside a disposable environment. It runs repository tests as your user. Temporary copies are not a sandbox. It reads committed HEAD, keeps current tests, searches up to 12 first-parent revisions and tries at most 20 isolated reverse hunks. It supports small tracked plain-file JavaScript projects with dependency-free Node tests. It does not install dependencies, run repository setup scripts, edit the checkout or guarantee correctness beyond observed tests. The web server never invokes this CLI.

## Limits

The village uses three allowlisted fixtures with fixed tests. It does not scan an entire GitHub account. The CLI handles a wider class of historical regressions where a working edit already exists. GitHub permissions can exceed the application’s two read operations. Use a restricted demo account and grant access only to the intended Sprite. Do not share personal state files, tokens or authenticated browser sessions.

## Credits

Hack-mas 2026 project by Hugo Irfenz Syarof. Fonts are bundled under their licenses in [licenses](licenses/). The short film features Hugo’s narration and [Kenney Impact Sounds](https://github.com/Boyquotes/kenney-impact-sounds-for-godot) (CC0).
