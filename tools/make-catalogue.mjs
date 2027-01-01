// Packs our own mod builds into zips and writes own-catalogue.json, which the app reads.
// Every DLL is checked with CompatCheck first. Usage: pnpm run catalogue --help
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import archiver from "archiver";
import semver from "semver";
import { parseOwnCatalogue } from "../src/shared/helpers/own-catalogue.helpers.ts";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { values: options } = parseArgs({
    options: {
        game: { type: "string", default: "1.47.0" },
        builds: { type: "string", default: path.join(root, "..", "cameraman") },
        out: { type: "string", default: path.join(root, "assets", "own-mods") },
        help: { type: "boolean", default: false },
    },
});

if (options.help) {
    console.log("pnpm run catalogue [--game 1.47.0] [--builds ../cameraman] [--out assets/own-mods]");
    console.log("Reads catalogue/mods-<game>.json. An existing catalogue in --out is extended: changed files get a new revision.");
    process.exit(0);
}

const PARALLEL_CHECKS = 3;
const ZIP_TIME = new Date("2000-01-01T00:00:00Z"); // the same files always give the same zip
const hash = (type, data) => crypto.createHash(type).update(data).digest("hex");
const normalise = name => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const definition = JSON.parse(fs.readFileSync(path.join(root, "catalogue", `mods-${options.game}.json`), "utf8"));

function listFiles(folder, only) {
    const files = fs.readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
        .filter(file => !only || only.includes(file))
        .sort();
    if (!files.length || (only && files.length !== only.length)) {
        throw new Error(`${folder} does not contain the expected files`);
    }
    return files;
}

/** Finds the JSON object around the first "id" of a BSIPA manifest, which mods carry inside their DLL. */
function readManifest(buffer) {
    const text = buffer.toString("utf8");
    for (const match of text.matchAll(/\{\s*(?:"\$?(?:schema)?"\s*:\s*"[^"]*"\s*,\s*)?"(?:id|name|author)"\s*:/g)) {
        let depth = 0;
        let inText = false;
        for (let i = match.index; i < Math.min(text.length, match.index + 20000); i++) {
            const char = text[i];
            if (inText) {
                if (char === "\\") i++;
                else if (char === "\"") inText = false;
            } else if (char === "\"") inText = true;
            else if (char === "{") depth++;
            else if (char === "}" && --depth === 0) {
                try {
                    const manifest = JSON.parse(text.slice(match.index, i + 1).replace(/,(\s*[}\]])/g, "$1"));
                    if (manifest.id && manifest.version && manifest.gameVersion) return manifest;
                } catch { /* some other JSON */ }
                break;
            }
        }
    }
    return null;
}

/**
 * Compilers write the full path of the debug file into a DLL, and with it the user name of whoever built it.
 * Only the file name is kept. Same length and no code touched, so a test in the game stays valid.
 */
function removeBuildPath(name, data) {
    if (!name.endsWith(".dll")) return data;
    const text = data.toString("latin1").replace(/[A-Z]:\\[^\0]{1,400}?\.pdb\0/g, match => (
        `${match.slice(match.lastIndexOf("\\") + 1)}`.padEnd(match.length, "\0")
    ));
    const cleaned = Buffer.from(text, "latin1");
    if (cleaned.length !== data.length) throw new Error(`${name} changed its size`);
    return cleaned;
}

function makeZip(files) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        const zip = archiver("zip", { zlib: { level: 9 } });
        zip.on("data", chunk => chunks.push(chunk)).on("end", () => resolve(Buffer.concat(chunks))).on("error", reject);
        files.forEach(({ name, data }) => zip.append(data, { name, date: ZIP_TIME, mode: 0o644 }));
        zip.finalize();
    });
}

function run(command, args) {
    return new Promise(resolve => {
        const child = spawn(command, args, { cwd: options.builds, windowsHide: true });
        let output = "";
        child.stdout.on("data", data => { output += data; });
        child.stderr.on("data", data => { output += data; });
        child.on("error", error => resolve({ code: -1, output: error.message }));
        child.on("close", code => resolve({ code, output }));
    });
}

/** Lines under "BROKEN" that no written exception explains */
async function compatCheck(dll, extraFolders) {
    const { code, output } = await run("dotnet", [
        "tools/CompatCheck/bin/Release/net9.0/CompatCheck.dll", "check", dll, `game/${options.game}`,
        ...extraFolders.flatMap(folder => ["--extra", folder]),
    ]);
    if (code !== 0 && code !== 1) {
        throw new Error(`CompatCheck could not check ${dll}: ${output.slice(0, 500)}`);
    }
    if (code === 0) {
        return [];
    }
    const broken = output.split(/\r?\n/)
        .slice(output.split(/\r?\n/).findIndex(line => line.startsWith("BROKEN")) + 1);
    const end = broken.findIndex(line => /^(CHECK BY HAND|OK)/.test(line));
    const problems = broken.slice(0, end < 0 ? undefined : end).filter(line => /^\s+- /.test(line)).map(line => line.trim().slice(2));
    if (!problems.length) {
        throw new Error(`CompatCheck failed for ${dll}, but its report was not understood`);
    }
    return problems.filter(problem => !definition.exceptions.some(({ dll: name, problem: text }) => (
        (!name || path.basename(dll) === name) && problem.includes(text)
    )));
}

async function inParallel(items, limit, work) {
    const results = [];
    let next = 0;
    await Promise.all(Array.from({ length: limit }, async () => {
        while (next < items.length) {
            const index = next++;
            results[index] = await work(items[index]);
        }
    }));
    return results;
}

async function getBeatModsNames() {
    const response = await fetch(`https://beatmods.com/api/mods?status=verified&gameVersion=${options.game}&gameName=BeatSaber&platform=steampc`);
    if (!response.ok) throw new Error(`BeatMods answered ${response.status}`);
    return new Set((await response.json()).mods.map(({ mod }) => normalise(mod.name)));
}

const extraFolders = [`refs/${options.game}`, `dist/mods-${options.game}`, ...definition.mods.map(mod => mod.folder)]
    .filter((folder, i, all) => all.indexOf(folder) === i && fs.existsSync(path.join(options.builds, folder)));

const cataloguePath = path.join(options.out, "own-catalogue.json");
const previous = fs.existsSync(cataloguePath) ? JSON.parse(fs.readFileSync(cataloguePath, "utf8")) : { sequence: 0, mods: [] };

const built = await inParallel(definition.mods, PARALLEL_CHECKS, async entry => {
    const folder = path.join(options.builds, entry.folder);
    const files = listFiles(folder, entry.files).map(name => ({ name, data: removeBuildPath(name, fs.readFileSync(path.join(folder, name))) }));
    const manifest = files.map(({ data }) => readManifest(data)).find(Boolean);
    if (!manifest) throw new Error(`No BSIPA manifest in ${entry.folder}`);

    const problems = [];
    for (const { name } of files.filter(file => file.name.endsWith(".dll") && !file.name.startsWith("Libs/Native/"))) {
        problems.push(...await compatCheck(path.join(entry.folder, name), extraFolders));
    }
    return { entry, files, manifest, problems };
});

const ownIds = new Set(built.map(({ manifest }) => normalise(manifest.id)));
const beatModsNames = await getBeatModsNames();
fs.mkdirSync(options.out, { recursive: true });

let changed = 0;
const mods = [];
for (const { entry, files, manifest, problems } of built) {
    const dependencies = Object.keys(manifest.dependsOn ?? {}).map(id => ({ id }));
    const missing = dependencies.filter(({ id }) => !ownIds.has(normalise(id)) && !beatModsNames.has(normalise(id)));
    const version = semver.valid(manifest.version, { loose: true });
    const contents = files.map(({ name, data }) => ({ path: name, sha256: hash("sha256", data), md5: hash("md5", data) }));

    const old = previous.mods.find(mod => mod.id === manifest.id)?.versions ?? [];
    const sameFiles = old.find(item => item.version === version && JSON.stringify(item.contents) === JSON.stringify(contents));
    const revision = sameFiles?.revision ?? Math.max(0, ...old.filter(item => item.version === version).map(item => item.revision)) + 1;

    let file = sameFiles?.file;
    if (!file || !fs.existsSync(path.join(options.out, file.name))) {
        const zip = await makeZip(files);
        file = { name: `${manifest.id.replace(/[^\w.-]/g, "_")}-${version}-${revision}.zip`, size: zip.length, sha256: hash("sha256", zip) };
        fs.writeFileSync(path.join(options.out, file.name), zip);
        changed++;
    }

    const isBlocked = problems.length > 0 || missing.length > 0;
    const reason = [...problems, ...missing.map(({ id }) => `needs ${id}, which is not available`)].join("; ");
    const checked = {
        gameVersion: options.game,
        compatCheck: problems.length ? "failed" : "passed",
        // A test in the game only counts for exactly the files that were tested
        gameTest: entry.gameTest ?? "untested",
    };

    const current = {
        version,
        revision,
        gameVersions: [...new Set([...(sameFiles?.gameVersions ?? []), options.game])],
        platforms: ["steam", "oculus"],
        dependencies,
        status: isBlocked ? "blocked" : checked.gameTest === "passed" ? "offered" : "testing",
        ...(reason || entry.notes ? { notes: reason || entry.notes } : {}),
        source: entry.source,
        file,
        contents,
        checks: [...(sameFiles?.checks ?? []).filter(item => item.gameVersion !== options.game), checked],
    };

    mods.push({
        id: manifest.id,
        name: manifest.name,
        summary: [manifest.description ?? ""].flat().join(" ").trim(), // a manifest may also have a list of lines
        license: entry.license,
        authors: entry.authors.length ? entry.authors : [manifest.author].filter(Boolean),
        category: entry.category,
        ...(entry.beatModsId ? { beatModsId: entry.beatModsId } : {}),
        ...(entry.pinned ? { pinned: true } : {}),
        versions: [current, ...old.filter(item => item !== sameFiles)],
    });
    console.log(`${isBlocked ? "BLOCKED" : checked.gameTest === "passed" ? "ok     " : "testing"} ${manifest.id} ${version} build ${revision}${reason ? `: ${reason}` : ""}`);
}

// Mods that are not built for this version any more stay known, so installed copies are still recognised
mods.push(...previous.mods.filter(mod => !mods.some(({ id }) => id === mod.id)));
const text = `${JSON.stringify({ schema: 1, sequence: previous.sequence + 1, generated: new Date().toISOString(), mods }, null, 2)}\n`;
parseOwnCatalogue(text); // the same check as in the app, which refuses the whole file at the first mistake
fs.writeFileSync(cataloguePath, text);
console.log(`${mods.length} mods, ${changed} new or changed zips, written to ${cataloguePath}`);
