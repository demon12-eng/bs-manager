const identity = require("./src/shared/app-identity.json");

// We have no certificate. The original project signs with its own.
const skipSigning = true;

const config = {
    extraResources: [
        "./assets/jsons/bs-versions.json",
        "./assets/jsons/patreons.json",
        "./assets/proto/song_details_cache_v1.proto",
        // Made by tools/make-catalogue.mjs, not part of the repository. Releases use the folder of make-public-mods.mjs.
        { from: process.env.OWN_MODS ?? "./assets/own-mods", to: "assets/own-mods" }
    ],
    productName: identity.name,
    appId: identity.appId,
    asarUnpack: "**\\*.{node,dll}",
    files: [
        "dist/**/*",
        "node_modules",
        "package.json"
    ],
    afterSign: ".erb/scripts/notarize.js",
    afterPack: ".erb/scripts/after-pack.js",
    win: {
        signExecutable: !skipSigning,
        signtoolOptions: skipSigning
            ? null
            : { signingHashAlgorithms: ["sha256"] },
        target: [
            "nsis",
            "nsis-web"
        ],
        icon: "./build/icons/win/favicon.ico",
        extraResources: [
            "./build/icons/win",
            "./assets/scripts/*.exe"
        ],
    },
    linux: {
        syncDesktopName: true,
        target: [
            "deb",
            "rpm",
        ],
        icon: "./build/icons/png",
        category: "Utility;Game;",
        extraResources: [
            "./build/icons/png",
            "./assets/scripts/bs-downloader"
        ],
        protocols: {
            name: identity.name,
            schemes: [
                identity.protocol,
                "beatsaver",
                "bsplaylist",
                "modelsaber",
                "web+bsmap",
            ],
        },
    },
    deb: {
        fpm: ["--after-install=build/after-install.sh"],
    },
    flatpak: {
        // Version of org.electronjs.Electron2.BaseApp
        baseVersion: "24.08",
        // Version of org.freedesktop.Platform
        runtimeVersion: "24.08",
        finishArgs: [
            // Wayland/X11 Rendering
            "--socket=wayland",
            "--socket=x11",
            "--share=ipc",
            // Open GL
            "--device=dri",
            // Audio output
            "--socket=pulseaudio",
            // Read/write home directory access
            "--filesystem=~/SaberDock:create", // Default installation folder
            "--filesystem=~/.steam/steam/steamapps:ro", // for the libraryfolders.vdf
            "--filesystem=~/.steam/steam/steamapps/common:create", // Steam game folder
            "--filesystem=~/.steam/steam/steamapps/common/Beat Saber:create", // For installing mods/maps to original Beat Saber version
            "--filesystem=~/Desktop", // allow writing shortcuts to desktop
            "--filesystem=~/.steam/steam/userdata", // allow writing steam shortcuts
            // Allow BSManager to create the compat folder if it does not exist
            "--filesystem=~/.steam/steam/steamapps/compatdata/620980:create",
            // Allow communication with network
            "--share=network",
            // System notifications with libnotify
            "--talk-name=org.freedesktop.Notifications",
            "--talk-name=org.freedesktop.Flatpak",
        ]
    },
    directories: {
        app: "release/app",
        buildResources: "assets",
        output: "release/build",
    },
    // No releases of our own yet, and never upload to those of the original project
    publish: null,
    // No file associations: .bplist files stay with an installed BS Manager
};

module.exports = config;
