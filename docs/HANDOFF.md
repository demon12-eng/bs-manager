# Handoff

Start here when continuing this project in a new session or on another computer. The plan with all reasons is in [OWN-PLAN.md](OWN-PLAN.md).

## Goal

Our own Beat Saber mod manager, based on BS Manager. It installs our own builds of the mods from a source we control, so a game update does not depend on others. Main development happens together with the owner.

Related: the `cameraman` repository, expected in the folder next to this one. It holds our Camera2 fork, `tools/CompatCheck`, `tools/get-mods.ps1` and, not in git, the mods we built ourselves in `dist/source-mods`.

## Status (2027-01-01)

The README lists what is different from BS Manager. Update that table when something changes here, or when upstream fixes one of the points.

Working name: **SaberDock**. Name, app ID, link handler and repository address are in one file, `src/shared/app-identity.json`. The page titles in `src/renderer/*.html` and the Linux folder in `electron-builder.config.js` repeat the name.

Base: upstream `6e20b30cb92fb0a80b6144b44bb934bf65e4556e`, 31 commits after v1.6.0.

Done:

- **Own identity.** Own name, icon, app ID, settings folder and install folder, so it can sit next to an installed BS Manager. It never updates itself (`updatesEnabled`), because the original's update address would replace it. Not signed. Own version numbers, starting with 0.1.0. It does not take over `.bplist` files.
- **Our own mods are installed from a catalogue**, together with BeatMods. Ours is used unless BeatMods has a higher version, or always if the entry is `pinned`. Every zip and file is checked with SHA-256. Only files in `Plugins`, `Libs` and `UserData` are allowed.
- **Installing is safer.** Outdated BSIPA backups are moved to `IPA Backups (outdated)` before `IPA.exe -n` runs, removing BSIPA is refused if it would restore an old game file, and mods that failed are named.
- **Faster:** four downloads at a time, unknown files are asked for once, and no update window at the start.
- **Less memory:** the database of all BeatSaver songs stays packed (`packed-song-details.class.ts`) and only songs that are looked up are unpacked. The app uses about 385 MB instead of 650 MB on the start page, and loading it takes 0.25 instead of 3.3 seconds. Compared with the old code for all 147,728 songs, no difference. This also fixes looking up playlist songs by their BeatSaver key, which never worked because the index was made before the data was loaded. Both would be useful upstream.

Tried in the built app with a made-up 1.47.0 folder that had an outdated backup: 27 mods installed in 7 seconds, all recognised afterwards, 14 of them ours, and the game file was not touched.

Installed on the main PC on 2026-12-25 next to BS Manager, with a separate full copy of 1.47.0 as its instance. It starts there and finds the copy.

The owner played from it for two hours on 2026-12-28, with SaberDock itself started as administrator.

**Fixed on 2026-12-28, still to be confirmed on the main PC:** launching the game as administrator from a normally started SaberDock (needed when Steam runs as administrator). PowerShell was started with `detached: true`, so it had no console and exited with code 0 without running the script. The bug is in upstream too (checked on 2026-12-28) and worth reporting there. A unit test now starts the real PowerShell. The Windows prompt itself cannot be tested automatically.

**Released on 2027-01-01: 0.1.0**, a test version, [saberdock-v0.1.0](https://github.com/demon12-eng/bs-manager/releases/tag/saberdock-v0.1.0). The installer was tried on the laptop: install, start, all 22 public mods and what they need into a made-up 1.47.0 folder (36 mods, no failure), uninstall. The uninstaller leaves the `saberdock://` link handler in the registry and the settings in `%APPDATA%\saberdock`.

**Released on 2027-01-01: 0.1.1**, [saberdock-v0.1.1](https://github.com/demon12-eng/bs-manager/releases/tag/saberdock-v0.1.1). New is an experimental Vivify; the app itself is unchanged. Tried the same way: 23 public mods and what they need, 37 in all, no failure.

The main PC has 0.1.1 with all 27 mods since 2027-01-01: the folder `win-unpacked` with the full `assets/own-mods` in `resources/assets/own-mods`. Its copy of 1.47.0 also got BetterSongSearch and Vivify, both not started yet.

**Not tested:** installing mods in a real folder, downloading a game, Linux.

| Branch or remote | Purpose |
|---|---|
| `main-own` | Our main branch |
| `master` | Untouched copy of upstream |
| `origin` | Remote, our public fork, github.com/demon12-eng/bs-manager. Its default branch is `main-own` |
| `upstream` | Remote, github.com/Zagrios/bs-manager |

## The catalogue of our own mods

```powershell
pnpm run catalogue --game 1.47.0
```

- Reads `catalogue/mods-1.47.0.json`: which build folders in `../cameraman` to use, licence, source commit and test state.
- Runs CompatCheck on every DLL, checks that every dependency exists, and writes the zips and `own-catalogue.json` to `assets/own-mods`. That folder is not in git but goes into the packaged app.
- Run it again after building a mod. Changed files get a new revision, unchanged ones stay as they are.
- A mod with a problem is written as `blocked` and not offered. If CompatCheck is wrong, add an entry with a reason under `exceptions`.
- `gameTest` is only `passed` if someone used exactly that build in the game. **Set it back when a build changes.** Everything else shows as "Ours, untested".
- Another catalogue can be put in the folder `OwnMods` inside the install folder. It is used instead of the bundled one.

New game version: build the mods in `cameraman`, copy the definitions file to the new version number, run the tool.

## Make a release

1. Raise `version` in `package.json` and `release/app/package.json`, and run `pnpm run catalogue` if a mod changed.
2. `pnpm run package:release` builds the installer `release/build/SaberDock Setup <version>.exe`.
3. Install it once, start it, uninstall it. Search the files for private details.
4. `gh release create saberdock-v<version> --prerelease --target <full commit hash>`. Not `v<version>`, because upstream has tags with such names.

- `tools/make-public-mods.mjs` makes the set of mods for it in `assets/own-mods-public`: without those marked `notPublic`, and with `LICENSES.txt`. A new mod needs its licence file in `catalogue/licenses`, otherwise the tool stops.
- Compilers write the folder of the build, and so the user name, into every DLL. `make-catalogue.mjs` removes it, and `make-public-mods.mjs` stops if there is still one. Code for the render graph also stores paths of source files, which needs `PathMap` in the build, as in `patches/Vivify.patch`.
- A build for the owner with all mods: copy `release/build/win-unpacked` and replace its `resources/assets/own-mods` with `assets/own-mods`, or run `electron-builder` without `OWN_MODS`, see below. The public version does not offer BeatLeader and AccSaber.

## Build and run

Needs Node 24 and pnpm 10.34.4. Used here: Node 24.24.0. Clone with `git clone -c core.longpaths=true …`, see Pitfalls. Rust is only needed to rebuild the programs in `externals`; Windows uses the prebuilt ones in `assets/scripts`.

```powershell
npm install -g pnpm@10.34.4
pnpm install --frozen-lockfile
pnpm run build                          # must come before the tests
pnpm run test --maxWorkers=2
pnpm run lint
```

Results on 2026-12-25: 51 test suites, 507 tests passed, 6 skipped, lint without errors.

- With little free memory, set `NODE_OPTIONS=--max-old-space-size=2048` and add `--child-concurrency=1` to the install.
- `pnpm exec tsc --noEmit --pretty false` reports errors in upstream's own code, 17 of them in `src`. Upstream does not run it, so only watch for new ones.
- Unpacked, unsigned app in `release/build/win-unpacked`:
  `SKIP_SIGNING=true CSC_IDENTITY_AUTO_DISCOVERY=false pnpm exec electron-builder build --dir --win --x64 --publish never --config electron-builder.config.js`
- There is no `publish` script any more. The original one uploads to upstream's repository.

### Start it safely

`pnpm start` runs the development version. Every normal start registers the `saberdock://` link handler in Windows. For a quick check without side effects (Git Bash):

```sh
SAFE_START_DIR="C:/some/empty/folder" NODE_ENV=production node_modules/electron/dist/electron.exe -r ./tools/safe-start.cjs .
```

It starts hidden, keeps all its files in that folder, saves a screenshot and exits after 20 seconds. `SAFE_START_SCRIPT` names a file with JavaScript to run in the window, for example to install mods into a made-up game folder.

### What the install scripts do

Read before running, nothing suspicious found. `preinstall` checks for pnpm. `postinstall` checks for native packages, installs `release/app` and downloads Electron. Both lock files only use the npm registry, with a checksum for every package. pnpm runs install scripts only for the packages listed in `pnpm-workspace.yaml`.

## Decisions

| Decision | Reason |
|---|---|
| Keep Electron and TypeScript | A rewrite does not help with the actual goal, see plan section 5 |
| Our catalogue is a second source next to BeatMods | Smallest change, and most mods still come from BeatMods |
| CompatCheck runs where we build, not in the app | It needs .NET and the reference files of the game |
| Official ScoreSaber build only | Its source shows that our own build could not upload scores |

### Open, for the owner

1. Is the name SaberDock fine?
2. BeatLeader and AccSaber are not in the public version. Ask their teams whether scores from our builds are accepted. Reactive has the MIT licence, but Yoga has no licence file for the build we use.
3. GitHub Issues are off for the fork, so the buttons for reporting problems in the app lead nowhere. Turn them on?
4. Is Linux and Oculus support needed? Keeping it costs little now.

## Pitfalls

- **Commit only with the no-reply address** set in this clone (`git config user.email`). The repository is public.
- **Try it on a copy of a game folder first.** It has not been used on a real one.
- Our SabersCore needs shader bundles in `UserData/AssetBundleLoadingTools`, which are not in its zip. The owner's 1.47.0 folder has them.
- The translations still say "BSManager". `i18n.service.ts` replaces the name when the text is shown, so upstream changes merge without conflicts.
- A new game version is not recognised until it is in the version list, which comes from upstream's GitHub.
- The wiki in `docs/wiki` has paths that are too long for Windows. Without `core.longpaths` the checkout fails after the clone. If that happened: `git config core.longpaths true`, `git reset`, `git restore --source=HEAD :/`.
- Four upstream files in `.github` were removed on purpose: publishing the wiki, Linux releases, the supporter list and funding. Do not bring them back in a merge.
- Starting the app from this folder can rewrite `assets/jsons/bs-versions.json` with upstream's latest list. Do not commit that by accident.
- The tests stop with "not built yet" until `pnpm run build` has run once.
- One test starts the prebuilt, unsigned `bs-downloader.exe` with invalid input. It does not use the network.

## Update from upstream

```powershell
git fetch upstream
git switch master && git merge --ff-only upstream/master
git switch main-own && git merge master
```

Then install, build and test again, and check whether `package.json` scripts changed before running them.

## Next steps

1. Try it with a copy of a real 1.47.0 folder, then start the game from it.
2. Signature for the catalogue, and downloading it instead of bundling it.
3. Check native DLLs too. CompatCheck does not see them.
4. Our own list of game versions, with upstream as a fallback.

Section 7 of the plan lists the remaining small steps.
