// Makes the set of our mods that goes into a release: without those marked "notPublic", with every licence text,
// and only if no file still contains a path of the computer it was built on. Run tools/make-catalogue.mjs first.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parseOwnCatalogue } from "../src/shared/helpers/own-catalogue.helpers.ts";
import { BsmZipExtractor } from "../src/main/models/bsm-zip-extractor.class.ts";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { values: options } = parseArgs({ options: { game: { type: "string", default: "1.47.0" } } });
const from = path.join(root, "assets", "own-mods");
const out = path.join(root, "assets", "own-mods-public");
const PATCHES = "https://github.com/demon12-eng/CS_BeatSaber_Camera2/blob/main/";
const PRIVATE_PATH = /[A-Z]:[\\/](Users|Documents and Settings)[\\/]/i;

const definition = JSON.parse(fs.readFileSync(path.join(root, "catalogue", `mods-${options.game}.json`), "utf8"));
const catalogue = parseOwnCatalogue(fs.readFileSync(path.join(from, "own-catalogue.json"), "utf8"));
// Two mods can share a repository, so the BeatMods number or the name of the folder decides
const hidden = definition.mods.filter(mod => mod.notPublic);
const isHidden = mod => hidden.some(({ beatModsId, folder }) => (
    beatModsId ? beatModsId === mod.beatModsId : path.basename(folder).startsWith(mod.id)
));

const mods = catalogue.mods.filter(mod => !isHidden(mod));
if (catalogue.mods.length - mods.length !== hidden.length) {
    throw new Error(`Expected to leave out ${hidden.length} mods, but found ${catalogue.mods.length - mods.length}`);
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const list = [];
const licences = new Map();
for (const mod of mods) {
    // Older versions stay in the list, so installed copies are recognised, but their files are not included
    const [current] = mod.versions;
    const zipPath = path.join(from, current.file.name);
    const data = fs.readFileSync(zipPath);
    if (crypto.createHash("sha256").update(data).digest("hex") !== current.file.sha256) {
        throw new Error(`${current.file.name} does not match the catalogue`);
    }

    const zip = await BsmZipExtractor.fromBuffer(data);
    for await (const entry of zip.entries()) {
        const content = await entry.read();
        // Text in .NET files has one or two bytes per letter
        if (PRIVATE_PATH.test(content.toString("latin1")) || PRIVATE_PATH.test(content.toString("latin1").replaceAll("\0", ""))) {
            throw new Error(`${entry.fileName} in ${current.file.name} contains a path of the computer it was built on`);
        }
    }
    zip.close();

    const { repository, commit, changes } = current.source;
    const name = repository.replace("https://github.com/", "").replace("/", "__");
    licences.set(name, fs.readFileSync(path.join(root, "catalogue", "licenses", `${name}.txt`), "utf8").replace(/^\uFEFF/, "").trim());
    list.push([
        `${mod.name} ${current.version}`,
        `  Authors: ${(mod.authors ?? []).join(", ")}`,
        `  Licence: ${mod.license}, text below under ${name}`,
        `  Source:  ${repository}/tree/${commit}`,
        `  Changes: ${changes?.startsWith("patches/") ? PATCHES + changes : changes ?? "none"}`,
    ].join("\n"));
    fs.copyFileSync(zipPath, path.join(out, current.file.name));
}

fs.writeFileSync(path.join(out, "own-catalogue.json"), `${JSON.stringify({ ...catalogue, mods }, null, 2)}\n`);
fs.writeFileSync(path.join(out, "LICENSES.txt"), [
    "These mods are included with SaberDock. They are unofficial builds. Please do not report problems with them to their authors.",
    ...list,
    ...Array.from(licences, ([name, text]) => `${"=".repeat(80)}\n${name}\n${"=".repeat(80)}\n\n${text}`),
].join("\n\n") + "\n");
console.log(`${mods.length} mods for a release, left out: ${hidden.map(({ folder }) => path.basename(folder)).join(", ")}`);
