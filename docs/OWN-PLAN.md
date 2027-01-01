# Plan: our own mod manager

Based on BS Manager, upstream commit `6e20b30cb92fb0a80b6144b44bb934bf65e4556e` (2026-12-10, 31 commits after v1.6.0). Written 2026-12-25.

**Verified** means read in the code or tested here. **Assumed** means not checked.

## Summary

- Keep the current stack and build on the fork. Do not rewrite now. See [section 5](#5-keep-the-stack-or-rewrite).
- The app has exactly one mod source, BeatMods, and it is built into two files. Adding our own source is a contained change.
- The real work is not the app but the catalogue: building the mods, checking them, testing them in the game and publishing them for each game version.
- The licence is GPL-3.0. We may change, share and rewrite it, but anything we give to others must be GPL-3.0 with source.
- Before anyone uses our build next to the original, it needs its own name, app ID and update address. Otherwise it can replace itself with the original.

## 1. Licence, name and logo

Verified from `LICENSE`, `package.json`, `README.md`, `CONTRIBUTING.md` and the source. This is our reading, not legal advice.

| What we do | Allowed | What it requires |
|---|---|---|
| Change it and use it ourselves | Yes | Nothing (section 2) |
| Give our version to others, free or paid | Yes | The whole app stays under GPL-3.0. Include the licence, keep existing notices, say that we changed it and when, and provide the complete source of that exact build (sections 4 to 6) |
| Rewrite it in Rust using this code as a base | Yes | A translation is still based on the original, so the result stays GPL-3.0 |
| Rewrite it without using this code | Yes | Free choice of licence, but only if it is really independent. Work by someone who follows this code closely is hard to call independent |
| Close the source or add restrictions | No | |

- `package.json` says `GPL-3.0-only`, so a later GPL version is not an option. `release/app/package.json` says `MIT`. That is probably a leftover from the project template. Treat everything as GPL-3.0.
- There are 66 author names in the history and no contributor agreement was found, so nobody can simply grant us another licence.
- Mods that the app downloads and installs are separate works with their own licences. The app's GPL does not extend to them, and theirs do not extend to the app (our reading of "aggregate" in section 5).
- **Name and logo:** the project states no rule about them. The GPL covers the image files, but does not grant trademark rights. Whether "BSManager" is a registered trademark was not checked. Use our own name and icon for anything we share, so nobody takes our build for the original, and credit BS Manager in the app and the README.

## 2. How the app works

Electron 43, React 18, TypeScript, RxJS, Tailwind, built with electron-vite. Three small Rust programs do work outside the app.

| Part | Lines | Contents |
|---|---|---|
| `src/main` | 11,600 | Services with all file, network and process work |
| `src/renderer` | 19,300 | Windows, pages and components |
| `src/shared` | 2,700 | Types and logic used by both sides |
| `src/__tests__` | 7,600 | 443 tests |
| `externals` | 8,000 | Rust: Steam downloader, admin start, Oculus sideloading switch |

The interface calls the main process through typed channels: `src/shared/models/ipc/ipc-routes.ts` lists them all (about 107), `src/main/ipcs` connects them to services.

| Area | Where (`src/main/services` unless noted) | What matters to us |
|---|---|---|
| Known game versions | `bs-version-lib.service.ts`, `assets/jsons/bs-versions.json` | Version, Steam manifest and Oculus ID. At runtime it is refreshed from **upstream's** GitHub |
| Instances | `bs-local-version.service.ts`, `installation-location.service.ts` | One folder per instance under `BSManager\BSInstances`, plus the Steam and Oculus installs. Writes `metadata.config` into the game folder |
| Version detection | `bs-local-version.service.ts` | Searches `globalgamemanagers` for a version from the known list. **A version missing from the list is not recognised at all** |
| Game download | `bs-version-download/`, `externals/bs-downloader` | Own Rust downloader, needs a Steam login that owns the game |
| Mods | `mods/` | See section 3 |
| BSIPA | `mods/bs-mods-manager.service.ts` | Unpacks into the game folder and runs `IPA.exe -n` |
| Launching | `bs-launcher/` | Steam and Oculus, start options, admin start, Proton on Linux |
| Maps, playlists, models | `additional-content/`, `thrid-party/` | BeatSaver and ModelSaber. Models are the old formats |
| Shared folders | `version-folder-linker.service.ts`, `folder-linker.service.ts` | Links maps and other folders between instances |
| Updates of the app | `auto-updater.service.ts`, `electron-builder.config.js` | Points to upstream's releases |

Everything except the mod source can stay as it is.

## 3. Where the mod list comes from, and what must change

### Today (verified)

1. `mods/beat-mods-api.service.ts` asks `beatmods.com/api/mods?status=verified&gameVersion=…&platform=…` and gets one version per mod.
2. `shared/helpers/mods-plan.helpers.ts` works out selection, dependencies, updates and the install list. Dependencies are numeric BeatMods version IDs.
3. `mods/bs-mods-manager.service.ts` downloads `beatmods.com/cdn/mod/<zipHash>.zip`, compares MD5 hashes and unpacks into `IPA\Pending`. BSIPA goes straight into the game folder.
4. Installed mods are found by looking up the MD5 of every DLL at BeatMods. **A mod that BeatMods does not know, such as every build of ours, is invisible**: not listed, not updated, not removable on its own.
5. The interface checks that BeatMods is reachable first. If it is down, the mods page shows only an error.

### Problems that affect us (verified by reading, not reproduced)

| Problem | Where | Effect |
|---|---|---|
| Result of a failed install is ignored | `installMods`, the loop calling `installMod` | A failed download or hash check still ends in "All mods have been installed". Only BSIPA failures are reported |
| Extra files are not noticed | `installMod`, `hashCount` | The check counts expected files. Unexpected files in the zip are installed too |
| Only MD5 | `installMod` | Fine against broken downloads, not against tampering |
| Old BSIPA backups survive | `clearIpaFolder` keeps `Backups` | If `winhttp.dll` is missing, `IPA.exe -n` runs and first restores the newest backup, even from an older game version. This is the crash from the 1.47.0 setup |
| Same risk on removal | `uninstallBSIPA` runs `--revert -n` | Restores the backup without checking which version it belongs to |
| Build suffix ignored | `safeLt` in `isModOutdated` | `1.0.0+modpack.2` does not count as newer than `1.0.0+modpack.1`. Our BeatLeader `0.10.0+modpack.1` counts as older than the official 0.10.101, so BeatMods would "update" it (tested with the `semver` package) |
| Core mods are forced | `getDefaultSelectedMods`, `mod-item.component.tsx` | The BeatMods version of BSIPA and SongCore is always selected and cannot be deselected |
| "verified" is trusted | whole flow | BeatSaberPlaylistsLib 1.7.2 is still listed for 1.47.0 and froze the song menu |

### Changes needed

| Step | Change |
|---|---|
| Source interface | `ModSource` with `getMods(version)`, `findByHash(hash)` and `getArchive(mod)`. BeatMods becomes one implementation, our catalogue the second |
| Identity | Text keys such as `own:SongCore` and `beatmods:58` instead of bare numbers. The numbers of two sources would collide |
| Merging | Settings: only ours, ours first, or BeatMods only. "Ours first" replaces the BeatMods entry of the same mod and redirects dependencies that point to it |
| Installed mods | Look up our own hashes first, then BeatMods. Also write a small record of what we installed, with source and revision |
| Install | SHA-256 for the zip and each file, exact file list, stop on the first failure and report it |
| BSIPA | Move backups of another game version aside, or use `--no-revert`. Check the game files before and after |
| Interface | Show source, check result and licence. Our mods stay usable when BeatMods is down |

**Recommended default: ours first, with BeatMods as an option the user turns on.** "Only ours" becomes sensible once the catalogue covers the needed mods.

## 4. Our own catalogue

### Format

One JSON file, `catalogue.json`, plus a signature file. JSON because the app and our PowerShell tools read it without extra libraries. The example values are made up.

```json
{
  "schema": 1,
  "sequence": 12,
  "generated": "2026-12-25T00:00:00Z",
  "mods": [
    {
      "id": "BeatSaberPlaylistsLib",
      "name": "BeatSaberPlaylistsLib",
      "summary": "Reads and writes playlists",
      "category": "library",
      "authors": ["Example"],
      "license": "MIT",
      "beatModsId": 176,
      "scoreSubmission": "not-applicable",
      "versions": [
        {
          "version": "1.7.3",
          "revision": 1,
          "gameVersions": ["1.47.0"],
          "platforms": ["steam", "oculus"],
          "dependencies": [{ "id": "SongCore", "range": "^3.17.0" }],
          "conflicts": [],
          "source": {
            "repository": "https://github.com/example/repo",
            "commit": "full 40 character commit",
            "changes": "What we changed, or none"
          },
          "file": {
            "url": "https://github.com/OWNER/REPO/releases/download/TAG/FILE.zip",
            "size": 12345,
            "sha256": "…"
          },
          "contents": [{ "path": "Plugins/Example.dll", "sha256": "…", "md5": "…" }],
          "checks": [
            { "gameVersion": "1.47.0", "compatCheck": "passed", "gameTest": "untested", "date": "2026-12-25", "notes": "" }
          ],
          "status": "testing"
        }
      ]
    }
  ]
}
```

Rules:

- **`id`** is the BSIPA mod ID and never changes. `beatModsId` says which BeatMods entry ours replaces.
- **`revision`** goes up with every build of ours. Order is version, then revision. This avoids the ignored build suffix.
- **`gameVersions`** lists exact versions. No ranges, because each one must have been checked.
- **`contents`** is the complete file list. Any other file is an error. Allowed folders: `Plugins`, `Libs`, `IPA`, `UserData`, and the game folder root only for BSIPA. Never `.url` or `.ini`, because BSIPA then refuses to load any mod.
- **`md5`** is only there because it also helps to recognise a file that BeatMods knows.
- **`status`** is `testing`, `offered` or `blocked`. A blocked version stays in the file with its reason, so the app can warn people who have it.
- **`compatCheck`** and **`gameTest`** are `passed`, `failed` or `untested`.
- **`scoreSubmission`** is `official-only`, `unknown`, `works` or `not-applicable`.
- A published version is never changed. A fix is a new revision.

### Hosting

| What | Where | Why |
|---|---|---|
| Mod zips | GitHub Releases of one catalogue repository | Free, stable links |
| `catalogue.json` and signature | The same repository | History shows every change |
| Source of the mods | Our forks, one branch per mod | The GPL and AGPL mods require us to provide the source of what we share |

If only the owner uses it, a private folder or a local file works too, and most sharing duties do not apply.

### Security

- Sign `catalogue.json` with Ed25519. Node has this built in, so no library is needed. The public key is part of the app, the private key stays with the owner and never goes into a repository.
- Order: check the signature, then the schema, then the SHA-256 of the zip, then every file. Only then write to the game folder.
- `sequence` only goes up. The app refuses an older catalogue, so nobody can serve an old one with a known broken mod.
- Download only from an allowed list of hosts, over HTTPS.
- This protects against changed files. It does not protect against a mistake in our own build, hence the gate below.

### CompatCheck as the gate

`tools/CompatCheck` in the cameraman repository lists what a DLL uses that a game version no longer has. It exits with 0 (nothing broken), 1 (broken) or 2 (could not run), and has `--json`. It needs .NET and the reference files of the game version, so it runs **where we build, not inside the app**. The app only shows the stored result.

A version becomes `offered` only if:

1. it was built from the recorded commit,
2. CompatCheck exits with 0 for **every** DLL in the zip, libraries included, for each listed game version,
3. native DLLs export every function that the other DLLs import. CompatCheck cannot see this; a wrong `yoga.dll` broke BeatLeader. This check still has to be written,
4. all dependencies resolve inside the catalogue, or in BeatMods if that is allowed,
5. BeatMods files that we rely on pass the same check. "Verified" is not enough,
6. a person started the game with it and opened the menus and a song.

Points 1 to 5 can be automatic. Point 6 cannot: CompatCheck does not see changed behaviour, shaders or menu layouts. Known false alarms, such as the nested `ObstacleConverter` classes, need a written exception with a reason.

### When a new game version comes out

1. Keep playing the old version in its own instance. Tell Steam to update only on launch, and start the game through the manager.
2. Add the version to our `bs-versions.json`. Without it the app does not recognise the new game. Upstream usually adds it quickly, so take it from there if possible.
3. Get the reference files with `setup-refs.ps1` in the cameraman repository, or check against the real game folder.
4. Run CompatCheck on every DLL of the current set. The result sorts the mods into "fits", "broken" and "needs a look".
5. Check BSIPA first, because everything depends on it. Use the official build.
6. Copy the entries that fit, with the new version, as `testing`. Rebuild broken libraries, then required mods, then the rest. Prefer an official build if one exists.
7. Create a new, clean instance. Never put mods into a folder whose `IPA\Backups` comes from an older version.
8. Test in the game, set `offered` or `blocked`, raise `sequence`, sign and publish.
9. Report fixes to the original authors, so we carry fewer changes of our own.

## 5. Keep the stack or rewrite

Measured here: installer 146 MB (upstream 1.6.0), unpacked 372 MB, about 1.0 GB of memory on the start page. The memory figure is the sum over four processes and counts shared parts more than once, so the real use is lower.

| | Keep Electron and TypeScript | Rust with Tauri, reuse the interface | Full rewrite, new interface |
|---|---|---|---|
| Effort | Small: mod source, catalogue, install checks | Large: 11,600 lines of services and about 107 channels, then retest everything | Largest: the above plus 19,300 lines of interface |
| Risk | Low, 443 tests pass today | High in game download, launching, folder links and Oculus | Highest |
| App size | Large | Much smaller, perhaps 10 to 30 MB (assumed) | Same as Tauri |
| Memory | High | Lower, but it still runs a browser engine for the interface (assumed) | Lowest with a native interface (assumed) |
| Upstream fixes | Can be merged. Upstream made 108 commits in the last year | By hand only | None |
| Lost at first | Nothing | Whatever is not ported yet, probably Linux and Oculus | Most features, 13 translations |
| Licence | GPL-3.0 | GPL-3.0 | GPL-3.0 if based on this code |

**Recommendation: keep the stack.**

- The owner's goal is to be independent of others for *mods*. A different programming language does not bring that closer; the catalogue does.
- The parts that gain most from Rust, the Steam downloader and the admin start, already are Rust programs.
- Size and memory are real drawbacks, but the game does not depend on them. The option to close the manager on launch exists already.
- Upstream keeps adding game versions and fixing downloads. A rewrite would give that up.

To keep a later rewrite possible: put new logic into small modules without Electron or interface code, and keep the catalogue format independent of the app. Reconsider if memory use disturbs playing in practice, upstream stops, or most of the app has been replaced anyway.

## 6. Limits

### Leaderboards

- **ScoreSaber: our own build will not upload scores.** Verified in its source (`src/Core/Api/UploadTrust` in `ScoreSaber/pc-mod`): an official build carries a build ID and credential, a development build needs a token, and without either no trusted upload session is created. The README says to ask the ScoreSaber admins for a development token. We must not copy credentials out of the official build. **Always offer the official ScoreSaber file.** That the server also rejects such uploads is assumed.
- **BeatLeader: unknown.** An earlier review found no signing step and no check for unofficial builds in the mod. What the server accepts or ranks was not tested. Ask the BeatLeader team, and prefer an official build once there is one for 1.47.
- **AccSaber:** the original repository is not public, so its rules are unknown. See the report in the cameraman repository.
- Mods that change gameplay can affect whether scores count. Do not change such rules in our builds.

### Licences of mods

Checked on 2026-12-25 for all 88 mods that BeatMods lists for 1.47.0, by the licence file in each repository. The files were sorted by script, not read one by one.

| Result | Count | Which |
|---|---|---|
| MIT, ISC, Unlicense, Apache | 55 | Includes BSIPA, SongCore, SiraUtil, BSML, Counters+, HitScoreVisualizer, BeatSaberPlaylistsLib, SabersCore. Not on BeatMods for 1.47.0, but also MIT: Camera2, BeatLeader, ScoreSaber, Heck |
| GPL-3.0 | 13 | Includes CustomSabersLite, HitsoundTweaks, LeaderboardCore, WhyIsThereNoLeaderboard, CatCore |
| LGPL | 1 | FFmpeg, parts of it GPL |
| No licence file found | 7 | **BeatSaverUpdater**, **Yoga binding**, **Reactive**, AssetComponents, DiscordCore, Enhancements, bHapticsMusical |
| Source repository no longer reachable | 5 | BeatSaverSharp, HideTheLogo, HideThePanels, MenuFloaters, WaitHoldUp |
| No source link, or a paid or vendor product | 6 | Final IK and Dynamic Bone (paid Unity assets), ScoreSaberSharp, bHaptics (own terms), two Microsoft libraries |
| Could not be checked | 1 | protobuf-net build (server error) |

Bold ones are used in the current 1.47.0 setup. The build report in the cameraman repository lists Reactive as MIT, but its original repository shows no licence, so clarify that before sharing it. From the same report: PlaylistManager, SongChartVisualizer and AccSaber are GPL-3.0; JDFixer and TimeSyncStutterFix are AGPL-3.0.

- MIT, ISC and similar: we may change and share them if we keep the copyright notice.
- GPL and AGPL: we may change and share them, but must publish our source under the same licence. AGPL also covers offering it as a network service.
- No licence: all rights stay with the author. Do not share a changed build. Link to the official file or ask.
- Rewriting: translating or closely following the original code keeps its licence. Only an independent implementation is free of it.
- Never put game files into our repositories or zips. That includes reference DLLs. BSIPA's licence also excludes its `Refs` folder.

### Other limits

- Every game version needs new work. BSIPA 5 will rename its namespaces, so all version 4 mods must be rebuilt then. The game update announced for spring 2027 brings a new menu system (both from the cameraman research notes).
- Vivify: since 2027-01-01 there is an experimental build, based on StevenTheDemon's version for the new renderer.
- Our installer would be unsigned, so Windows shows a warning. A signing certificate costs money. The price was not checked.
- The three `.exe` files in `assets/scripts` are prebuilt by upstream and unsigned. `bs-downloader.exe` handles the Steam login. Its source is in the repository and both always changed in the same commit, but nobody here has verified that they match. Build them ourselves before sharing anything.

## 7. Next steps

Each step is small enough to review and test on its own. **Steps 1 to 4, 6, 7, 9 and 10 are done** (2026-12-25, see `HANDOFF.md`). Step 5 was not needed: our mods are merged into the BeatMods list instead.

1. **Owner decides:** name and icon, private or shared, default mod source. See `HANDOFF.md`.
2. **Own identity:** name, app ID, settings folder, install folder, link handler and update address. Turn updates off until we have releases of our own. Do this before anyone runs our build next to the original.
3. **Fix the install result:** report failed mods, reject unexpected files. Useful for upstream too.
4. **Protect against old BSIPA backups**, with tests on a fake game folder.
5. **Source interface:** move BeatMods behind `ModSource` without changing behaviour.
6. **Catalogue reader:** a first, display-only version is on branch `feature/own-catalogue`. Review it and merge or change it.
7. **Catalogue tool:** a script that takes the mod folders in the cameraman repository, runs CompatCheck and writes entries with hashes.
8. **Native DLL check** for the gate.
9. **Install from the catalogue** with SHA-256, and recognise our mods as installed.
10. **Merging:** "ours first", redirected dependencies, revision order.
11. **Signature** and downloading the catalogue.
12. **Own list of game versions**, with upstream as a fallback.
13. **Build the three Rust programs ourselves** and compare.
14. **GitHub:** fork, automatic build and first release. The workflows in `.github` publish the wiki on a push to `master`, so review them before the first push.
