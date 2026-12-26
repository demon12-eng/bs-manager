# Handoff

Start here when continuing this project in a new session or on another computer. The plan with all reasons is in [OWN-PLAN.md](OWN-PLAN.md).

## Goal

Our own Beat Saber mod manager, based on BS Manager. It installs our own builds of the mods from a source we control, so a game update does not depend on others. Main development happens together with the owner.

Related: the `cameraman` repository, expected in the folder next to this one. It holds our Camera2 fork, `tools/CompatCheck`, `tools/get-mods.ps1` and, not in git, the mods we built ourselves in `dist/source-mods`.

## Status (2026-12-25)

- Base: upstream `6e20b30cb92fb0a80b6144b44bb934bf65e4556e`, 31 commits after v1.6.0. The app code on `main-own` is unchanged; only `docs/` files and `tools/` were added.
- Install, build, lint and all tests work on Windows 11. The built app starts and shows its start page.
- Not tested: downloading a game, installing mods, launching the game, the installer, Linux.
- **Nothing has been pushed, so this work exists only on the laptop.** There is no fork on GitHub, because the login there had expired. To continue on another computer before that is fixed, copy the folder, or run `git bundle create own.bundle --all` and clone from that file.
- Node was not installed on the laptop. A portable copy in a temporary folder was used, so install Node 24 first. If pnpm then complains about the store location, let it recreate `node_modules`.

| Branch or remote | Purpose |
|---|---|
| `main-own` | Our main branch |
| `master` | Untouched copy of upstream |
| `feature/own-catalogue` | First small piece, waiting for review, see below |
| `upstream` | Remote, github.com/Zagrios/bs-manager |

### Branch `feature/own-catalogue`

Reads `own-catalogue.json` from the BSManager install folder and lists its mods for the current game version below the BeatMods list. It is for display only and does not change how mods are selected or installed. Without the file, nothing is shown. A damaged file is rejected as a whole, with the reason on screen.

Format: section 4 of the plan. Only `schema`, `id`, `name`, `summary`, `license` and, per version, `version`, `revision`, `gameVersions`, `platforms`, `status`, `source` and `checks` are read so far. `file`, `contents`, `dependencies` and `sequence` are not checked yet, and there is no signature check.

Checked on 2026-12-25: 21 new tests, all 458 tests pass, and seen working in the app with a made-up instance and catalogue. The texts are English only.

## Build and run

Needs Node 24 and pnpm 10.34.4. Used here: Node 24.24.0. Clone with `git clone -c core.longpaths=true …`, see Pitfalls. Rust is only needed to rebuild the programs in `externals`; Windows uses the prebuilt ones in `assets/scripts`.

```powershell
npm install -g pnpm@10.34.4
pnpm install --frozen-lockfile
pnpm run build                          # must come before the tests
pnpm run test --maxWorkers=2
pnpm run lint
```

Results on 2026-12-25: 48 test suites, 437 tests passed, 6 skipped (Linux only or similar), lint without errors.

- With little free memory, set `NODE_OPTIONS=--max-old-space-size=2048` and add `--child-concurrency=1` to the install.
- `pnpm exec tsc --noEmit` reports 88 errors in upstream's own code. Upstream does not run it, so only watch for new ones.
- Unpacked, unsigned app in `release/build/win-unpacked`:
  `SKIP_SIGNING=true CSC_IDENTITY_AUTO_DISCOVERY=false pnpm exec electron-builder build --dir --win --x64 --publish never --config electron-builder.config.js`
- **Never run `pnpm run publish`.** It is set to upload to upstream's repository.

### Start it safely

`pnpm start` runs the development version. Every normal start registers the `bsmanager://` link handler in Windows and uses the settings and folders of an installed BS Manager. For a quick check without side effects (Git Bash):

```sh
SAFE_START_DIR="C:/some/empty/folder" NODE_ENV=production node_modules/electron/dist/electron.exe -r ./tools/safe-start.cjs .
```

It starts hidden, keeps all its files in that folder, saves a screenshot and exits after 20 seconds.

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

1. Name and icon. Do not share it as "BSManager".
2. Private use only, or shared with others? Sharing means publishing the source and taking care of the licences of the mods.
3. Default mod source. Recommended: ours first, BeatMods as an option.
4. Which GitHub account hosts the fork and the catalogue.
5. Is Linux and Oculus support needed? Keeping it costs little now.

## Pitfalls

- **Our build is not yet separate from the original.** It has the same name, app ID, settings folder and update address. By default the app updates itself at the start, so an installed build of ours would replace itself with upstream's next release, and share its settings with an installed BS Manager. Change this before installing it anywhere.
- **Do not use it on the owner's real game folders yet.** It runs `IPA.exe -n`, which can restore an outdated backup and break the game (plan, section 3).
- "All mods have been installed" is also shown when a mod failed.
- Mods we built ourselves do not show up as installed, because only BeatMods is asked.
- A new game version is not recognised until it is in the version list, which comes from upstream's GitHub.
- The wiki in `docs/wiki` has paths that are too long for Windows. Without `core.longpaths` the checkout fails after the clone. If that happened: `git config core.longpaths true`, `git reset`, `git restore --source=HEAD :/`.
- The workflow `docs.yaml` publishes `docs/wiki` as a GitHub wiki on a push to `master`. Review `.github/workflows` before the first push.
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

See section 7 of the plan. First: the owner's decisions above, then our own identity, then the install fixes.
