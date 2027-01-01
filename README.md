# SaberDock

An **unofficial fork of [BS Manager](https://github.com/Zagrios/bs-manager)** for Beat Saber that can install its own checked builds of mods, next to those from BeatMods. It is made so that a game update does not leave you waiting for every single mod.

- Not made, supported or endorsed by the BS Manager team. Please do not report problems with this fork to them.
- **[Download the latest version](https://github.com/demon12-eng/bs-manager/releases)** for Windows. It is an early test version. So far one person has used SaberDock, to play from a separate copy of 1.47.0.
- How it works, how to build it and what is missing: [docs/HANDOFF.md](docs/HANDOFF.md).
- Licence: GPL-3.0, like the original. All credit for the app itself goes to [Zagrios and the contributors](https://github.com/Zagrios/bs-manager/graphs/contributors).

## What is different from BS Manager

SaberDock is based on BS Manager 1.6.0 plus the 31 commits made after it, up to [`6e20b30`](https://github.com/Zagrios/bs-manager/commit/6e20b30cb92fb0a80b6144b44bb934bf65e4556e) of 10 December 2026. Everything not listed here is meant to work as in the original: game versions, maps, playlists, models and launch options.

| | BS Manager | SaberDock |
|---|---|---|
| **Where mods come from** | BeatMods | BeatMods and a catalogue of our own builds, for mods that have no working official build for a new game version. Ours are marked "Ours" or "Ours, untested". |
| **Which build you get** | The one on BeatMods | Ours, unless BeatMods has a newer version. A few mods always use ours. |
| **Compatibility** | Relies on BeatMods | Our own builds are also compared with the files of the game version. A build that does not fit is not offered. |
| **Mods that do not work** | Not explained | Our mods that are known not to fit a game version are listed below the mods, with the reason |
| **Your own set of mods** | Not possible | A catalogue in the folder `OwnMods` of the install folder is used instead of the included one |
| **When BeatMods is down** | No mods can be installed | Our own mods can still be installed, if the other mods they need are already there |
| **Installing BSIPA after a game update** | An outdated BSIPA backup in the game folder can overwrite current game files, and the game then crashes at the start | Outdated backups are moved aside first. Removing BSIPA is refused if it would bring back old game files. |
| **When a mod fails to install** | Skipped without a message | The mods that failed are named, with the reason |
| **Mod downloads** | One at a time | Up to four at a time |
| **Refreshing the list of mods** | Asks BeatMods about every unknown file each time | Asks once about each unknown file |
| **Memory on the start page** | About 650 MB | About 385 MB, because the song database stays packed (measured on one PC) |
| **Loading the song database** | About 3.3 seconds | About 0.25 seconds (measured on one PC) |
| **Starting the game as administrator** (needed if Steam runs as administrator) | The Windows prompt may not appear, and the game does not start | Fixed, but not yet confirmed with the real Windows prompt |
| **Finding playlist songs by their BeatSaver key** | Does not find them | Fixed |
| **App updates** | Updates itself | Never updates itself |
| **Signature** | Signed | Not signed, so Windows may show a warning |
| **`.bplist` files** | Opens them | Leaves them to BS Manager |

SaberDock has its own name, icon, settings and install folder, so both apps can be installed side by side.

**Good to know**

- The download includes 23 of our own mods, among them Camera2, Chroma, Noodle Extensions, Vivify, JDFixer, BetterSongSearch and PlaylistManager, with their licences and sources in `resources\assets\own-mods\LICENSES.txt`. Our builds of BeatLeader and AccSaber, and two libraries for BeatLeader, are left out, mainly because it is not known whether the servers accept scores from them.
- The files of our own mods are not in this repository, only [the list of them](catalogue/mods-1.47.0.json). If you build SaberDock yourself without them, it offers the mods from BeatMods only.
- There are own builds for Beat Saber 1.47.0 only.
- **Vivify is experimental.** It is based on [StevenTheDemon's version](https://github.com/StevenTheDemon/Vivify) for the new graphics of the game, with [changes of ours](https://github.com/demon12-eng/CS_BeatSaber_Camera2/blob/main/patches/Vivify.patch), and has not been tried in the game yet. Most maps were made for older game versions, so some effects can look wrong.
- The texts that SaberDock adds are in English only.
- Not tested yet: installing mods into a real game folder, downloading a game version, and Linux.
- The comparison is with the original as of 1 January 2027. It may have changed since.

## The original README

Everything below is from BS Manager. Its download links lead to BS Manager, not to SaberDock.

---

<a name="readme-top"></a>

<!-- PROJECT SHIELDS -->
<!--
*** I'm using markdown "reference style" links for readability.
*** Reference links are enclosed in brackets [ ] instead of parentheses ( ).
*** See the bottom of this document for the declaration of the reference variables
*** for contributors-url, forks-url, etc. This is an optional, concise syntax you may use.
*** https://www.markdownguide.org/basic-syntax/#reference-style-links
-->

<!--
----------------------------------------
    BSManager
----------------------------------------
-->
<div align="center">
  <a href="https://github.com/Zagrios/bs-manager">
    <img src="resources/readme/SVG/icon.svg" alt="Logo" width="250" height="250">
  </a>
  <h1><b>BSManager</b></h1>
  <p>
    Download, manage and customize your versions of <a href="https://beatsaber.com/">Beat Saber</a> with a simple click!
  </p>
  <p>
    <a
      href="https://github.com/Zagrios/bs-manager/issues/new?template=1-bug-report.yaml">Report
      Bug</a>
    ·
    <a
      href="https://github.com/Zagrios/bs-manager/issues/new?template=2-feature-request.yaml">Request
      Feature</a>
    ·
    <a href="https://github.com/Zagrios/bs-manager/security/policy">Report a security vulnerability</a>
  </p>
  <hr>
</div>

<!--
----------------------------------------
    BADGES
----------------------------------------
-->
<div align="center">
  <a href="https://github.com/Zagrios/bs-manager/stargazers"><img
      src="https://img.shields.io/github/stars/Zagrios/bs-manager?style=for-the-badge" alt="Stargazers" /></a>
  <a href="https://github.com/Zagrios/bs-manager/network/members"><img
      src="https://img.shields.io/github/forks/Zagrios/bs-manager?style=for-the-badge" alt="Forks" /></a>
  <a href="https://github.com/Zagrios/bs-manager/blob/master/LICENSE"><img
      src="https://img.shields.io/github/license/Zagrios/bs-manager?style=for-the-badge" alt="License" /></a>
  <a href="https://github.com/Zagrios/bs-manager/graphs/contributors"><img
      src="https://img.shields.io/github/contributors/Zagrios/bs-manager?style=for-the-badge" alt="Contributors" /></a>
  <a href="https://github.com/Zagrios/bs-manager/issues"><img alt="GitHub issues"
      src="https://img.shields.io/github/issues/Zagrios/bs-manager?style=for-the-badge"></a>
  <br>
  <a href="https://discord.gg/uSqbHVpKdV"><img
      src="https://img.shields.io/badge/-DISCORD-5865f2?style=for-the-badge&logo=discord&logoColor=ffffff"
      alt="discord" /></a>
  <a href="https://twitter.com/BSManager_"><img
      src="https://img.shields.io/badge/-Twitter-black?style=for-the-badge&logo=X" alt="Twitter" /></a>
<a href="https://www.bsmanager.io">
  <img src="https://img.shields.io/badge/-WebSite-00649c?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAwIDEwMDAiPgogIDxnIGZpbGw9IiMzYjgyZmYiPgogICAgPHBhdGggZD0ibTYyNi43NSA0ODUuOTEgMjAuODIgMzUxLjk0YTM1LjIxIDM1LjIxIDAgMCAxLTE1LjQ5IDMxLjM2bC0xNDQuNzEgOTYuMTRoLS4wNmEzNS41NiAzNS41NiAwIDAgMS0xMS4zMSA0Ljc3IDM0Ljg1IDM0Ljg1IDAgMCAxLTIzLjUxLTIuODdMMTM2LjU4IDgwOS45YTExNS40NSAxMTUuNDUgMCAwIDEtNjMuNzUtOTYuNDlMNTIgMzYxLjQ2YTM1LjI2IDM1LjI2IDAgMCAxIDE1LjIzLTMxLjIxbDE0NS4wNS05Ni4zNmEzNS43MiAzNS43MiAwIDAgMSAxMS4yNy00LjcgMzQuODcgMzQuODcgMCAwIDEgMjMuNTEgMi44N0w1NjMgMzg5LjQyYTExNS40MSAxMTUuNDEgMCAwIDEgNjMuNzUgOTYuNDlaIi8+CiAgICA8cGF0aCBmaWx0ZXI9ImJyaWdodG5lc3MoMzAlKSIgZD0ibTYxMy43OCA0ODYuNjcgMjAuODIgMzUyYTIyLjM0IDIyLjM0IDAgMCAxLTMyLjI2IDIxLjMxTDI4Ni40IDcwMi41N0ExMDIuNDMgMTAyLjQzIDAgMCAxIDIyOS44MyA2MTdMMjA5IDI2NWEyMi4zNSAyMi4zNSAwIDAgMSAzMi4yNi0yMS4zMkw1NTcuMiA0MDEuMDVhMTAyLjQyIDEwMi40MiAwIDAgMSA1Ni41OCA4NS42MloiLz4KICA8L2c+CiAgPHBhdGggZD0iTTcxOC4yOSA3NzYuNDggNzAwIDgwNC4xOGMtNDAuNjMgMzkuNS04Ny4wNiA2Ny4yNS0xMzMuODEgOTAuNzUtODcuMzIgNDMuOS0yMDMuNjcgNzcuMTktMjQ5IDkwLjM0YTQ4IDQ4IDAgMCAxLTI2LjE3LjE2Yy02NC0xNy43Mi0xODguNjItNzItMjM2LjI4LTEyNS40OWE0LjIzIDQuMjMgMCAwIDEgNS4zLTYuNDVjMzUuNjQgMjAuODcgMTExLjIyIDU3LjY0IDE1Ni4zNyA3NC4yMiA0OS4xOCAxOC4wNiA4MS4yOSA4Ljc0IDkyLjI4LTMuMjZhNC43NyA0Ljc3IDAgMCAxIDcuMjQuMjFjMTkuNTEgMjQgMTA3LjI2IDQuNiAxNjYuNjQtMTMgNjQuMzQtMTkgMTg1Ljg1LTc2LjU2IDIzNS43Mi0xMzUuMThabS0xOTYuMiAxNTcuMzMtMTQ3LjQ1IDU1LjY4YTMuOTIgMy45MiAwIDAgMCAxLjQ0IDcuNThsNTQuNjItLjc3YTM1LjYzIDM1LjYzIDAgMCAwIDE5LTUuNzlsNzYtNDkuNTVhNCA0IDAgMCAwLTMuNjEtNy4xNVpNMjE4LjkyIDE5NS41NmMtMjEuMTQuMDctMzMuNTUgMzUuODYtMzMuMTYgODkuMDguMiAyOCAyLjU4IDkyLjc0IDQuNzkgMTQ3LjczLjIzIDUuNzEtOC4xOCA2LjQ4LTkgLjgxbC0zOC40Mi0yNzAuNzFhNC4zOCA0LjM4IDAgMCAxIDcuMTItNCA2My42MyA2My42MyAwIDAgMCAyMS45MyAxMS44NSA0LjYxIDQuNjEgMCAwIDAgNS45LTMuNzJjNC4yLTI3LjcgMTYuNjMtNTguNzQgMzcuMzUtODguNzRhNC4zNiA0LjM2IDAgMCAxIDcuNTYuNjljMTAuODYgMjMuODcgNDkgMTAzLjggOTMuMzQgMTUyLjc5YTQuNjUgNC42NSAwIDAgMS01LjYyIDcuMjJjLTM2LjU3LTE5LjM4LTgzLjAxLTQzLjAyLTkxLjc5LTQzWm0tMTUuNDcgMzg0LjhhNC41MSA0LjUxIDAgMCAxLTQuNDYtMy45MmwtMTMuODItMTA3LjI5YTQuNSA0LjUgMCAwIDEgOC45My0xLjE1bDEzLjgyIDEwNy4yOWE0LjUgNC41IDAgMCAxLTMuODkgNSAzLjg2IDMuODYgMCAwIDEtLjU4LjA3Wk01NzcuMDggNTQuNThjLTQ2Ljc5IDE1Ljg1LTExNS40NSA0MC41Ni0xNTguNzMgNjIuNzlhMzUuNSAzNS41IDAgMCAwLTE4LjU3IDI0LjUzYy0zLjk1IDE5LjQ5LTExIDU2LjA5LTE5IDEwNy4yNi0uNyA0LjQ4LTcuMzYgMy43OC03LjExLS43NWwxMC42Ni0xOTQuNzNhMy43OCAzLjc4IDAgMCAxIDcuNDYtLjY2bDMuNDkgMTQuODVhMi41NyAyLjU3IDAgMCAwIDQuNjkuNzdjNi4xOC0xMCAyMi4zNy0zMi43OSA1Ny4zMi02NWE0LjEzIDQuMTMgMCAwIDEgNi41NiA0LjcybC0zMi41NCA3Mi44OXM3OC43OC0xOS4zNyAxNDQtMzMuMDljNC4xMS0uODcgNS42OSA1LjA4IDEuNzcgNi40MloiIGZpbGw9IiNmZmYiIHN0cm9rZT0iYmxhY2siLz4KICA8ZyBmaWxsPSIjZjQ0Ij4KICAgIDxwYXRoIGZpbHRlcj0iYnJpZ2h0bmVzcyg2MCUpIHNhdHVyYXRlKDEyMCUpIiBkPSJtOTQ3LjA3IDQxMC4zNS01Ny43NSAzNDcuNzlhMzUuMTggMzUuMTggMCAwIDEtMjIuMDYgMjcuMTVsLTE2Mi40MyA2MS42NWgtLjA2YTM1LjUyIDM1LjUyIDAgMCAxLTEyLjA2IDIuMTEgMzQuODMgMzQuODMgMCAwIDEtMjIuMjktOGwtMjczLjE3LTIyMy41YTExNS40MyAxMTUuNDMgMCAwIDEtNDAuNzYtMTA4LjIybDU3Ljc1LTM0Ny44QTM1LjI1IDM1LjI1IDAgMCAxIDQzNiAxMzQuNDdsMTYyLjgzLTYxLjc5YTM1LjUxIDM1LjUxIDAgMCAxIDEyLTIuMDggMzQuODMgMzQuODMgMCAwIDEgMjIuMjkgOGwyNzMuMTkgMjIzLjUyYTExNS4zOCAxMTUuMzggMCAwIDEgNDAuNzYgMTA4LjIzWiIvPgogICAgPHBhdGggZD0iTTkzNC4yNSA0MDguMjIgODc2LjUgNzU2YTIyLjM0IDIyLjM0IDAgMCAxLTM2LjE4IDEzLjYzbC0yNzMuMTctMjIzLjVhMTAyLjQyIDEwMi40MiAwIDAgMS0zNi4xNy05Nmw1Ny43NS0zNDcuODNhMjIuMzQgMjIuMzQgMCAwIDEgMzYuMTgtMTMuNjNsMjczLjE3IDIyMy41MWExMDIuNDIgMTAyLjQyIDAgMCAxIDM2LjE3IDk2LjA0WiIvPgogIDwvZz4KICA8ZWxsaXBzZSBmaWxsPSIjZmZmIiBzdHJva2U9ImJsYWNrIiBjeD0iNzMyLjYxIiBjeT0iNDI5LjE2IiByeD0iNjIuODMiIHJ5PSIxMTAuNzMiIHRyYW5zZm9ybT0icm90YXRlKC0xNS40NSA3MzIuNzAzIDQyOS4xOTkpIi8+Cjwvc3ZnPg=="  alt="Website" /></a>
  <a href="https://www.patreon.com/bsmanager"><img
      src="https://img.shields.io/badge/-🤍%20Support%20BSM-EC4546?style=for-the-badge" alt="Donation" /></a>
</div>

<!--
----------------------------------------
    TABLE OF CONTENTS
----------------------------------------
-->
<div>
  <hr>
    <details open>
    <summary><b>Table of Contents</b></summary>
    <ul>
        <li>
        <details>
            <summary><a href="#bsmanager-your-beat-saber-assistant">BSManager: Your Beat Saber Assistant</a></summary>
            <ul>
            <li><a href="#what-is-it">What is it?</a></li>
            <li><a href="#why-use-it">Why use it?</a></li>
            <li><a href="#built-with">Built with</a></li>
            <li><a href="#how-to-install">How to install?</a></li>
            </ul>
        </details>
        </li>
        <li>
        <details>
            <summary><a href="#version-management">Version Management</a></summary>
            <ul>
            <li><a href="#downloading-multiple-versions">Downloading Multiple Versions</a></li>
            <li><a href="#multi-version-sharing">Multi-Version Sharing</a></li>
            <li><a href="#importing-an-existing-version-of-beat-saber">Importing an Existing Version of Beat Saber</a></li>
            <li><a href="#launch-arguments">Launch Arguments</a></li>
            <li><a href="#shortcut-creation">Shortcut Creation</a></li>
            </ul>
        </details>
        </li>
        <li>
        <details>
            <summary><a href="#download-and-installation">Download and Installation</a></summary>
            <ul>
            <li><a href="#features">Features</a></li>
            </ul>
        </details>
        </li>
        <li>
        <details>
            <summary><a href="#customization">Customization</a></summary>
            <ul>
            <li><a href="#tool">Tool</a></li>
            <li><a href="#beat-saber-instance">Beat Saber Instance</a></li>
            </ul>
        </details>
        </li>
        <li>
        <details>
            <summary><a href="#more-information">More Information</a></summary>
            <ul>
            <li><a href="#support">Support</a></li>
            <li><a href="#credits">Credits</a></li>
            <li><a href="#contributing">Contributing</a></li>
            </ul>
        </details>
        </li>
    </ul>
    </details>
    <div align="right">
    [<a href="#readme-bot">Go to bottom</a>]
    </div>
</div>


<!--
----------------------------------------
    BSMANAGER: YOUR BEAT SABER ASSISTANT
----------------------------------------
-->
<div align="center">
  <hr>
  <h1><b>BSManager: Your Beat Saber Assistant</b></h1>
</div>

<!--
    WHAT IS IT?
----------------------------------------
-->
<div>
  <h2>What is it?</h2>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> simplifies your <a href="https://beatsaber.com/">Beat
      Saber</a> experience by centralizing the management of mods, maps, and game versions in one place.</p>
</div>

<!--
    WHY USE IT?
----------------------------------------
-->
<div>
  <h2>Why use it?</h2>
  <ul>
    <li><strong>Easy</strong>: Manage and switch between different instances of <a href="https://beatsaber.com/">Beat
        Saber</a> simply.</li>
    <li><strong>Accessibility</strong>: Access a multitude of content with just a few clicks.</li>
    <li><strong>Customization</strong>: Adapt <a href="https://github.com/Zagrios/bs-manager">BSManager</a> to your
      tastes without technical hassles.</li>
  </ul>
  <b>Start your enhanced experience with <a href="https://beatsaber.com/">Beat Saber</a> and explore all the features
    offered by <a href="https://github.com/Zagrios/bs-manager">BSManager</a>!</b>
</div>

<div align="center">
  <br>
  <video src="https://github.com/Zagrios/bs-manager/assets/40648115/012b0196-74ef-4ee5-86a4-49e835612f96"/>
</div>

<!--
    BUILT WITH
----------------------------------------
-->
<div>
  <h2><b>Built With</b></h2>
  <ul>
    <li>
      <a href="https://electron-react-boilerplate.js.org/"><img
          src="https://img.shields.io/badge/-Electron%20React%20Boilerplate-black?style=for-the-badge&logo=Electron"
          alt="Electron React Boilerplate"></a>
    </li>
    <li>
      <a href="https://github.com/SteamRE/DepotDownloader"><img
          src="https://img.shields.io/badge/-Depot%20Downloader-2a475e?style=for-the-badge&logo=steam"
          alt="Depot Downloader"></a>
    </li>
    <li>
      <a href="https://rxjs.dev/"><img
          src="https://img.shields.io/badge/-RxJs-purple?style=for-the-badge&logo=ReactiveX" alt="RxJs"></a>
    </li>
    <li>
      <a href="https://tailwindcss.com/"><img
          src="https://img.shields.io/badge/-Tailwind%20CSS-white?style=for-the-badge&logo=Tailwind%20CSS"
          alt="TailWind CSS"></a>
    </li>
  </ul>
</div>

<!--
    HOW TO INSTALL
----------------------------------------
-->
<div>
  <h2><b>How to install?</b></h2>
</div>

<div>
  <h3><b>Windows Installation</b></h3>
  <ul>
    <li>Download and install <a href="https://www.bsmanager.io">BSManager</a> from one of the following sources:</li>
        <ul>
            <li><a href="https://github.com/Zagrios/bs-manager/releases/latest">GitHub</a></li>
            <li><a href="https://www.bsmanager.io">Official Website</a></li>
            <li><a href="https://www.nexusmods.com/beatsaber/mods/18?tab=files">Nexus Mods</a></li>
        </ul>
    <li>Execute the installer and <a href="https://github.com/Zagrios/bs-manager">BSManager</a> will start itself.</li>
    <li>Once it's done, if you want to download a version, select a version and download it! </li>
    <li>From the version page you can choose options, launch the version, and more!</li>
  </ul>
</div>

<div align="center">
  <video src="https://github.com/Zagrios/bs-manager/assets/40648115/4215384e-eb68-40da-884c-f21df491ef75" />
</div>

<div>
  <h3><b>Linux Installation</b></h3>
  <p>BSManager is also available on Linux! Follow the step-by-step guide in our <a href="https://github.com/Zagrios/bs-manager/wiki/Linux">Linux installation wiki</a> to set it up properly.</p>
</div>

<!--
----------------------------------------
    VERSION MANAGEMENT
----------------------------------------
-->
<div align="center">
  <hr>
  <h1><b>Version management</b></h1>
</div>
<div>
  <p>With <a href="https://github.com/Zagrios/bs-manager">BSManager</a>, manage your <a
      href="https://beatsaber.com/">Beat Saber</a> versions with ease, allowing the download of new versions and
    preserving
    existing ones, provided that you own the game on a Steam or Oculus (PC) account.</p>
</div>

<!--
    DOWNLOADING MULTIPLE VERSIONS
----------------------------------------
-->
<div>
  <h2>Downloading Multiple Versions</h2>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> allows you to safely and easily access different versions of Beat Saber, ensuring flexibility for modding or version-specific preferences.</p>
  <p>To download a version, you can authenticate using two methods:</p>
  <ul>
    <li><strong>via Steam</strong>: Authenticate securely using your Steam credentials or by scanning a QR code with the Steam Guard app.</li>
    <li><strong>via Oculus</strong>: BSManager redirects you to the official Oculus website for authentication to retrieve your token securely. Alternatively, you can follow <a href="https://github.com/Zagrios/bs-manager/wiki/How-to-obtain-your-Oculus-Token">this guide</a> to obtain your token manually and paste it into BSManager.</li>
  </ul>
  <p>For detailed instructions on installing versions, follow this tutorial:  
    👉 <a href="https://github.com/Zagrios/bs-manager/wiki/install-or-import-a-version">How to install or import a version</a>
  </p>
</div>

<div align="center">
  <img src="https://github.com/Zagrios/bs-manager/assets/40648115/09d579de-8b8e-45d3-8829-21a25cc7daf8" alt=""/>
</div>

<!--
    MULTI-VERSION SHARING
----------------------------------------
-->
<div>
  <h2>Multi-Version Sharing</h2>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> facilitates the sharing of your maps, models, and
    custom files between different versions of <a
      href="https://beatsaber.com/">Beat Saber</a>. Thanks to an intuitive user interface, you can easily share
    your files from one version to another, ensuring a consistent and continuous gaming experience across all your
    installations.</p>
</div>

<div align="center">
  <video src="https://github.com/Zagrios/bs-manager/assets/40648115/ba39aceb-f55f-4e58-8386-51fcfaad4957"/>
</div>

<!--
    IMPORTING AN EXISTING VERSION OF BEAT SABER
----------------------------------------
-->
<div>
  <h2>Importing an Existing Version of Beat Saber</h2>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> allows easy importing and organizing of your existing
    versions of <a href="https://beatsaber.com/">Beat Saber</a>, enabling you to retain
    all your previously downloaded or created data while taking advantage of <a
      href="https://github.com/Zagrios/bs-manager">BSManager</a>'s management features.</p>
</div>

<div align="center">
  <video src="https://github.com/Zagrios/bs-manager/assets/40648115/cdedb951-d97a-474d-a217-2422be3919f7"/>
</div>

<!--
    LAUNCH ARGUMENTS
----------------------------------------
-->
<div>
  <h2>Launch Arguments</h2>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> provides advanced management of launch arguments for <a href="https://beatsaber.com/">Beat Saber</a>, allowing you to customize your gaming experience.</p>

  <h3>Predefined Arguments</h3>
  <ul>
    <li><strong>Oculus Mode</strong>: Allows you to use Oculus's VR composer while bypassing SteamVR, which may improve performance. (Only useful if you launch the game via Steam).</li>
    <li><strong>FPFC Mode</strong>: Enables "First Person Flying Controller" mode, allowing you to navigate menus using the keyboard (WASD) and mouse without a VR headset.</li>
    <li><strong>Debug Mode</strong>: Activates the IPA debug console, displaying logs used by mods.</li>
    <li><strong>Map Editor</strong>: Launches the official Beat Saber map editor instead of the game.</li>
  </ul>

  <h3>Custom Arguments</h3>
  <p>You can also add your own custom launch arguments by inserting them into "Advanced Launch" and separating them with a semicolon (;).</p>

  <h3>Pinning Arguments</h3>
  <p>You can now pin your favorite launch arguments for quick access. By default, only <strong>Oculus Mode</strong> and <strong>Debug Mode</strong> are pinned.</p>
</div>

<div align="center">
  <img src="https://github.com/user-attachments/assets/c247b237-9c49-4e7b-9366-aeb1dd3b7b9a" alt="" />
</div>

<!--
    SHORTCUT CREATION
----------------------------------------
-->
<div>
  <h2>Shortcut Creation</h2>
  <p>Create shortcuts to easily access your different versions of <a href="https://beatsaber.com/">Beat Saber</a> with <a href="https://github.com/Zagrios/bs-manager">BSManager</a>.
  </p>
  <p>To learn how to create a shortcut, follow the tutorial available here:  
    👉 <a href="https://github.com/Zagrios/bs-manager/wiki/create-a-shortcut">Shortcut Creation Guide</a>
  </p>
  <p>This allows you to quickly and easily launch your preferred version of <a href="https://beatsaber.com/">Beat Saber</a> with the desired settings.
  </p>
</div>

<div align="center">
  <video src="https://github.com/Zagrios/bs-manager/assets/40648115/bfa1e97d-6392-4dec-a1fc-bb05048cf6d2" />
</div>

<!--
----------------------------------------
    DOWNLOAD AND INSTALLATION
----------------------------------------
-->
<div align="center">
  <hr>
  <h1><b>Download and Installation</b></h1>
</div>

<div>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> centralizes and simplifies the management of beatmaps, playlists, mods, and models, offering seamless downloads and sharing between different <a href="https://beatsaber.com/">Beat Saber</a> versions.</p>
</div>

<div>
  <h2>Features</h2>
  <p>With <a href="https://github.com/Zagrios/bs-manager">BSManager</a>, you can manage your:  
  </p>
  <ul>
    <li><b>Maps:</b> Browse and download maps directly from sources like <a href="https://beatsaver.com">Beat Saver</a>, <a href="https://bsaber.com">BeastSaber</a>, <a href="https://scoresaber.com">ScoreSaber</a>, and <a href="https://www.beatleader.xyz">Beat Leader</a>.</li>
    <li><b>Playlists:</b> Search for and download playlists directly from BSManager, just like maps. 😉
    <li><b>Mods:</b> Manage and install mods via the "Mods" tab, offering the same features as Mod Assistant.</li>
    <li><b>Models:</b> Add and manage models easily with the integration of the <a href="https://modelsaber.com">Model Saber</a> API.</li>
  </ul>
  <p>For detailed instructions on each feature, check the following guides:</p>
  <ul>
    <li>👉 <a href="https://github.com/Zagrios/bs-manager/wiki/install-any-map">Install Any Map</a></li>
    <li>👉 <a href="https://github.com/Zagrios/bs-manager/wiki/install-all-playlists-you-want">Install Playlists</a></li>
    <li>👉 <a href="https://github.com/Zagrios/bs-manager/wiki/install-mods-on-your-version">Install Mods</a></li>
    <li>👉 <a href="https://github.com/Zagrios/bs-manager/wiki/modify-models-in-your-beat-saber">Manage Models</a></li>
  </ul>
</div>

<!--
----------------------------------------
    CUSTOMIZATION
----------------------------------------
-->
<div align="center">
  <hr>
  <h1><b>Customization</b></h1>
</div>
<div>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> offers various options to customize both the tool
    itself and your <a href="https://beatsaber.com/">Beat Saber</a> instances, allowing you to create a user experience
    that is uniquely yours.</p>
</div>

<!--
    TOOL
----------------------------------------
-->
<div>
  <h2>Tool</h2>
  <p>Adjust the appearance of <a href="https://github.com/Zagrios/bs-manager">BSManager</a> to your preferences with a
    variety of customization options available in the tool's settings:</p>
  <ul>
    <li><strong>Theme</strong>: Choose between a light or dark theme, or follow the system settings for seamless integration into your work environment.</li>
    <li><strong>Color</strong>: Select your preferred primary and secondary colors using hexadecimal codes, allowing you
      to customize the visual appearance of the tool to your liking.</li>
  </ul>
</div>

<div align="center">
  <video src = "https://github.com/Zagrios/bs-manager/assets/40648115/d2c1b0ec-a2f5-41b5-99d5-c4c2cd34cbd4" />
</div>

<!--
    BEAT SABER INSTANCE
----------------------------------------
-->
<div>
  <h2>Beat Saber Instance</h2>
  <p>For each <a href="https://beatsaber.com/">Beat Saber</a> instance, <a
      href="https://github.com/Zagrios/bs-manager">BSManager</a> offers customization options accessible via the version
    settings and by clicking on "Edit":</p>
  <ul>
    <li><strong>Name</strong>: Name your instances in a way that distinguishes and identifies them easily when switching
      from one to another.</li>
    <li><strong>Color</strong>: Customize the appearance of your instances by choosing a specific color for each of
      them.</li>
  </ul>
</div>

<div align="center">
  <video src="https://github.com/Zagrios/bs-manager/assets/40648115/f66a2c99-770e-42ca-9a71-b1806946ad0c" />
</div>

<!--
----------------------------------------
    MORE INFORMATION
----------------------------------------
-->
<div align="center">
  <hr>
  <h1><b>More Information</b></h1>
</div>
<div>
  <p><a href="https://github.com/Zagrios/bs-manager">BSManager</a> has an active community and a support team ready to
    assist you with any questions or issues you may encounter.</p>
</div>

<!--
    SUPPORT
----------------------------------------
-->
<div>
  <h2>Support</h2>
  <p>For quick and interactive support, it is recommended to join our <a href="https://discord.gg/uSqbHVpKdV">Discord
      server</a>. For bugs or more complex issues, you can also submit an <a href="https://github.com/Zagrios/bs-manager/issues">issue on
      GitHub</a>.</p>
</div>

<!--
    CREDITS
----------------------------------------
-->
<div>
  <h2>Credits</h2>
  <ul>
    <li><a href="https://github.com/Zagrios">Zagrios</a> - Lead Developer & Founder. (Mathieu Gries)</li>
    <li><a href="https://github.com/Iluhadesu">Iluhadesu</a> - Co-Developer & Co-Founder, Discord Bot Developer.</li>
    <li><a href="https://github.com/GaetanGrd">GaetanGrd</a> - Co-Developer & Co-Founder, Documentation Lead.</li>
    <li><a href="https://github.com/cheddZy">cheddZy</a> - Icon Creator.</li>
    <li><a href="https://github.com/Insprill">Insprill</a> - Co-Developer, Linux Developer, AUR Maintainer.</li>
    <li><a href="https://github.com/silentrald">silentrald</a> - Co-Developer, Linux Developer, deb/rpm/flatpak Maintainer.</li>
  </ul>
</div>

<!--
    CONTRIBUTING
----------------------------------------
-->
<div>
  <h2>Contributing</h2>
  <p>If you'd like to contribute, check out the <a
      href="https://github.com/Zagrios/bs-manager/blob/master/CONTRIBUTING.md">contributing guide</a>.</p>
  <p>Thank you to all the people who already contributed to <a
      href="https://github.com/Zagrios/bs-manager">BSManager</a>!</p>
  <div align="center">
    <a href="https://github.com/Zagrios/bs-manager/graphs/contributors">
      <img src="https://contrib.rocks/image?repo=Zagrios/bs-manager" alt="Contributor list" />
    </a>
  </div>
</div>

<!-- 
----------------------------------------
    Others
----------------------------------------
-->
<div align="right">
  [<a href="#readme-top">Return to top</a>]
  <hr>
</div>

<a name="readme-bot"></a>
