# apps/desktop — workspace contract

> Root contract: [/AGENTS.md](../../AGENTS.md). It applies here in full.
> This file records only what is true in `apps/desktop` and not at the root.

**What:** the order manager as a Windows app — Tauri 2, one window over the site's own `/admin/<slug>/gestor`. Rust in `src-tauri/`, and one local page in `shell/`. Why it is shaped this way: [the plan](../../docs/plans/2026-12-24--app-windows-do-gestor.md).

## Rules in addition to the root's

1. **The manager is the web's.** No screen and no rule about orders is written here: a change to `apps/web` reaches every installed app with no new version. What belongs here is what a browser tab cannot do — ring with no tap, a tray, a Windows notification, opening with the computer, staying awake, updating itself.

2. **One command, one origin.** The site may call `report` and nothing else (`main.rs`, the capability): it runs in a window that could otherwise ask Windows for anything. A new command is named in `build.rs`, granted in `main.rs`, and takes nothing it would be unsafe to let any page of the site say — shop windows are on the same origin. The site is fixed at build time (`BEELINK_ORIGIN`), never read from the computer.

3. **The bridge has two halves**, `src/bridge.rs` and `apps/web/src/lib/desktop-app.ts`. An installed app is older than the site for as long as its computer was off, so a change adds: a field the app does not know is ignored, and one it needs is never taken away.

4. **The words of an order come from the site**, in the report. Only the tray's menu and the shell's page have copy here, in pt-BR.

5. **Closing hides; only "Sair" quits.** An update waits until no order waits and nobody is using the window (`update.rs`).

## Releasing

`version` in `package.json` is the app's version. A push to `main` that raises it builds, signs and publishes ([desktop-release.yml](../../.github/workflows/desktop-release.yml)) to the GitHub release `gestor-windows`, and the installed apps update themselves; one that does not raise it publishes nothing. The web's `/api/desktop/download` and `/api/desktop/latest` lead there, so moving the files is a change to the web and not to installed apps.

- **`TAURI_SIGNING_PRIVATE_KEY`** is a secret of the repository, and its public half is `plugins.updater.pubkey` in `tauri.conf.json`. Lose the private one and no installed app can ever be updated again: each has to be downloaded by hand.
- It is **not** the Windows code-signing certificate, which the app does not have yet. Without one, SmartScreen says "editor desconhecido" to who downloads it.

## Commands

| Command | What it does |
|---|---|
| `pnpm --filter desktop tauri dev` | on Windows: the app, over the published site |
| `BEELINK_ORIGIN=http://localhost:3000 pnpm --filter desktop tauri dev` | over the web running on this computer |
| `cargo clippy --target x86_64-pc-windows-gnu` | in `src-tauri`, on Linux with `mingw-w64`: checks the Windows code without Windows |
| `pnpm --filter desktop smoke <exe>` | on Windows: opens the built app over a stand-in for the site; needs a build with `BEELINK_ORIGIN=http://localhost:4173` |

`pnpm ci-check` does not build the app — it needs Windows. CI's `desktop` jobs do.

## Traps

- **`additional_browser_args` replaces Tauri's own.** The three features Tauri disables are repeated in `window.rs`; a flag added anywhere else drops them.
- **A Windows notification shows only for an installed app**: Windows knows the app by the shortcut its installer makes. A debug build borrows PowerShell's name.
- **`identifier` is for good.** It names the settings folder, the signed-in session and the updates: changing it is another app.
