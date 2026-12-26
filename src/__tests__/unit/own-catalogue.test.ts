import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import React from "react";
import TestRenderer from "react-test-renderer";
import archiver from "archiver";
import { OwnCatalogueService } from "main/services/mods/own-catalogue.service";
import { OwnCatalogueMessages, OwnModBadge } from "renderer/components/version-viewer/slides/mods/own-catalogue-section.component";
import { getBlockedOwnMods, getOwnCandidates, isAllowedModPath, mergeOwnMods, ownNumericId, parseOwnCatalogue } from "shared/helpers/own-catalogue.helpers";
import { getModsState, getModsToInstall, isVersionOutdated } from "shared/helpers/mods-plan.helpers";
import { BbmCategories, BbmFullMod, BbmPlatform, BbmStatus } from "shared/models/mods/mod.interface";
import { BsStore } from "shared/models/bs-store.enum";
import { OwnCatalogueMod, OwnCatalogueModVersion, OwnCatalogueNotice } from "shared/models/mods/own-catalogue.model";

let mockInstallFolder: string;

jest.mock("electron-log", () => ({ error: jest.fn() }));
jest.mock("main/services/installation-location.service", () => ({
    InstallationLocationService: { getInstance: () => ({ installationDirectory: () => mockInstallFolder }) },
}));
jest.mock("main/services/utils.service", () => ({
    UtilsService: { getInstance: () => ({ getAssetsPath: (name: string) => `${mockInstallFolder}/assets/${name}` }) },
}));
jest.mock("renderer", () => ({ logRenderError: jest.fn() }));
jest.mock("renderer/services/bs-mods-manager.service", () => ({ BsModsManagerService: {} }));
jest.mock("renderer/hooks/use-service.hook", () => ({ useService: () => ({}) }));

const hash = (type: string, data: string | Buffer) => crypto.createHash(type).update(data).digest("hex");
const content = (filePath: string, data: string) => ({ path: filePath, sha256: hash("sha256", data), md5: hash("md5", data) });

function createVersion(changes: Partial<OwnCatalogueModVersion> = {}): OwnCatalogueModVersion {
    return {
        version: "1.0.0",
        revision: 1,
        gameVersions: ["1.47.0"],
        platforms: ["steam", "oculus"],
        dependencies: [],
        status: "offered",
        source: { repository: "https://github.com/example/mod", commit: "0123456789abcdef0123456789abcdef01234567" },
        file: { name: "Example-1.0.0-1.zip", size: 1, sha256: hash("sha256", "zip") },
        contents: [content("Plugins/Example.dll", "dll")],
        checks: [{ gameVersion: "1.47.0", compatCheck: "passed", gameTest: "untested" }],
        ...changes,
    };
}

function createCatalogue(...versions: unknown[]) {
    return { schema: 1, mods: [{ id: "Example", name: "Example mod", license: "MIT", versions }] };
}

const parse = (value: unknown) => parseOwnCatalogue(JSON.stringify(value));

const candidates = (mods: Partial<OwnCatalogueMod>[]) => getOwnCandidates(
    parse({ schema: 1, mods: mods.map(mod => ({ name: mod.id, license: "MIT", versions: [createVersion()], ...mod })) }), "1.47.0", "steam"
);

function createBeatMod(id: number, name: string, modVersion = "1.0.0", dependencies: number[] = []): BbmFullMod {
    return {
        mod: {
            id, name, summary: "", description: "", gameName: "BeatSaber", category: BbmCategories.Other, authors: [], status: BbmStatus.Verified,
            iconFileName: "", gitUrl: "", lastApprovedById: null, lastUpdatedById: null, createdAt: new Date(0), updatedAt: new Date(0),
        },
        version: {
            id: id * 100, modId: id, author: null, modVersion, platform: BbmPlatform.UniversalPC, zipHash: "", status: BbmStatus.Verified,
            dependencies, contentHashes: [], supportedGameVersions: [], downloadCount: 0,
        },
    };
}

describe("own catalogue", () => {
    describe("reading the file", () => {
        it("accepts a valid catalogue, also with a byte order mark and unknown fields", () => {
            const text = JSON.stringify({ ...createCatalogue(createVersion()), sequence: 3 });

            expect(parseOwnCatalogue(text).mods[0].id).toBe("Example");
            expect(parseOwnCatalogue(`\uFEFF${text}`).mods).toHaveLength(1);
        });

        it.each([
            ["another schema", { schema: 2, mods: [] as unknown[] }, "schema must be 1"],
            ["a list instead of an object", [] as unknown[], "catalogue must be an object"],
            ["missing mods", { schema: 1 }, "mods must be a list"],
            ["a wrong version", createCatalogue(createVersion({ version: "new" })), "mods[0].versions[0].version"],
            ["revision 0", createCatalogue(createVersion({ revision: 0 })), "mods[0].versions[0].revision"],
            ["no game version", createCatalogue(createVersion({ gameVersions: [] })), "mods[0].versions[0].gameVersions"],
            ["an unknown status", createCatalogue({ ...createVersion(), status: "verified" }), "mods[0].versions[0].status"],
            ["a source that is not https", createCatalogue(createVersion({ source: { ...createVersion().source, repository: "file:///C:/mod" } })), "source.repository"],
            ["a short commit", createCatalogue(createVersion({ source: { ...createVersion().source, commit: "0123456" } })), "source.commit"],
            ["a zip in another folder", createCatalogue(createVersion({ file: { name: "../x.zip", size: 1, sha256: hash("sha256", "") } })), "file.name"],
            ["no files", createCatalogue(createVersion({ contents: [] })), "contents must be a list with at least one file"],
            ["the same file twice", createCatalogue(createVersion({ contents: [content("Plugins/A.dll", "a"), content("Plugins/a.dll", "b")] })), "contents[1].path must be unique"],
            ["a wrong hash", createCatalogue(createVersion({ contents: [{ ...content("Plugins/A.dll", "a"), sha256: "abc" }] })), "contents[0].sha256"],
        ])("rejects %s and says where", (_name, value, message) => {
            expect(() => parse(value)).toThrow(message);
        });

        it("rejects the same mod twice, ignoring upper and lower case", () => {
            const catalogue = createCatalogue(createVersion());
            const [mod] = catalogue.mods;

            expect(() => parse({ ...catalogue, mods: [mod, { ...mod, id: "EXAMPLE" }] })).toThrow("mods[1].id must be unique");
        });

        it.each(["Plugins/A.dll", "Libs/Native/yoga.dll", "UserData/A/b c.json"])("allows the file %s", filePath => {
            expect(isAllowedModPath(filePath)).toBe(true);
        });

        it.each([
            "A.dll", "winhttp.dll", "Plugins/", "Plugins/../winhttp.dll", "Plugins/./A.dll", "Plugins//A.dll", "/Plugins/A.dll", "C:/Plugins/A.dll",
            "Plugins\\A.dll", "Plugins/a\\..\\..\\b.dll", "Beat Saber_Data/Managed/Main.dll", "IPA/Pending/A.dll", "Plugins/A.dll:x", "Plugins/A.dll.",
            "Plugins/nul.dll", "Plugins/A.url", "Plugins/A.INI", 5,
        ])("refuses the file %s", filePath => {
            expect(isAllowedModPath(filePath)).toBe(false);
        });
    });

    describe("choosing the version for a game", () => {
        const choose = (...versions: OwnCatalogueModVersion[]) => getOwnCandidates(parse(createCatalogue(...versions)), "1.47.0", "steam");

        it("leaves out mods for other game versions or platforms", () => {
            expect(choose(createVersion({ gameVersions: ["1.40.8"] }), createVersion({ platforms: ["oculus"] }))).toEqual([]);
        });

        it("takes the highest version, then the highest revision", () => {
            const [{ version }] = choose(
                createVersion({ version: "1.9.0", revision: 7 }),
                createVersion({ version: "1.10.0", revision: 1 }),
                createVersion({ version: "1.10.0", revision: 2 }),
            );

            expect(version).toMatchObject({ version: "1.10.0", revision: 2 });
        });

        it("never offers a blocked version, and reports it if there is no other", () => {
            const blocked = createVersion({ version: "2.0.0", status: "blocked", notes: "Crashes" });
            const report = (...versions: unknown[]) => getBlockedOwnMods(parse(createCatalogue(...versions)), "1.47.0", "steam");

            expect(choose(blocked, createVersion())[0].version.version).toBe("1.0.0");
            expect(choose(blocked)).toEqual([]);
            expect(report(blocked, createVersion())).toEqual([]);
            expect(report(blocked)).toEqual([{ name: "Example mod", version: "2.0.0", notes: "Crashes" }]);
        });

        it("only uses check results of the same game version", () => {
            const [{ full }] = choose(createVersion({
                gameVersions: ["1.46.0", "1.47.0"],
                checks: [{ gameVersion: "1.46.0", compatCheck: "passed", gameTest: "passed" }],
            }));

            expect(full.version.own).toMatchObject({ compatCheck: "untested", gameTest: "untested" });
        });

        it("gives negative, stable numbers that differ between builds", () => {
            expect(ownNumericId("a@1.0.0#1")).toBe(ownNumericId("a@1.0.0#1"));
            expect(ownNumericId("a@1.0.0#1")).not.toBe(ownNumericId("a@1.0.0#2"));
            ["", "a", "Example", "z".repeat(500)].forEach(text => expect(ownNumericId(text)).toBeLessThan(0));
        });
    });

    describe("merging with BeatMods", () => {
        const find = (mods: BbmFullMod[], name: string) => mods.find(mod => mod.mod.name === name);

        it("replaces the same mod and points its dependants to ours", () => {
            const merged = mergeOwnMods(
                [createBeatMod(1, "Library"), createBeatMod(2, "User", "1.0.0", [100, 300]), createBeatMod(3, "Other")],
                candidates([{ id: "Library", beatModsId: 1 }])
            );

            expect(merged).toHaveLength(3);
            expect(find(merged, "Library").version.own.revision).toBe(1);
            expect(find(merged, "User").version.dependencies).toEqual([find(merged, "Library").version.id, 300]);
        });

        it("leaves a higher official version alone, unless ours is pinned", () => {
            const official = [createBeatMod(1, "Library", "1.0.1")];

            expect(mergeOwnMods(official, candidates([{ id: "Library", beatModsId: 1 }]))[0].version.own).toBeUndefined();
            expect(mergeOwnMods(official, candidates([{ id: "Library", beatModsId: 1, pinned: true }]))[0].version.own).toBeDefined();
        });

        it("finds dependencies in both lists, by number or by name, and reports missing ones", () => {
            const merged = mergeOwnMods([createBeatMod(22, "BS Utils"), createBeatMod(5, "Renamed")], candidates([
                { id: "Library" },
                { id: "User", versions: [createVersion({ dependencies: [{ id: "library" }, { id: "BSUtils" }, { id: "Old", beatModsId: 5 }, { id: "Gone" }] })] },
            ]));
            const user = find(merged, "User").version;

            expect(user.dependencies).toEqual([find(merged, "Library").version.id, 2200, 500]);
            expect(user.own.missingDependencies).toEqual(["Gone"]);
        });

        it("installs ours together with what it needs", () => {
            const merged = mergeOwnMods([createBeatMod(1, "BSIPA")], candidates([
                { id: "Library" },
                { id: "User", versions: [createVersion({ dependencies: [{ id: "Library" }, { id: "BSIPA" }] })] },
            ]));

            const names = getModsToInstall(getModsState(merged, []), [find(merged, "User")]).map(mod => mod.mod.name);
            expect(names.sort()).toEqual(["BSIPA", "Library", "User"]);
        });
    });

    describe("updates", () => {
        const [first, second] = [1, 2].map(revision => candidates([{ id: "A", beatModsId: 1, versions: [createVersion({ revision })] }])[0].full.version);
        const official = createBeatMod(1, "A").version;

        it("sees a new build of the same version", () => {
            expect(isVersionOutdated(first, second)).toBe(true);
            expect(isVersionOutdated(second, first)).toBe(false);
            expect(isVersionOutdated(first, first)).toBe(false);
        });

        it("offers to change between ours and the official one", () => {
            expect(isVersionOutdated(official, first)).toBe(true);
            expect(isVersionOutdated(first, official)).toBe(true);
            expect(isVersionOutdated(undefined, first)).toBe(false);
        });
    });

    describe("service", () => {
        const service = OwnCatalogueService.getInstance();
        const version = { BSVersion: "1.47.0" };
        const folder = () => path.join(mockInstallFolder, "OwnMods");
        const writeCatalogue = (text: string, target = folder()) => {
            fs.mkdirSync(target, { recursive: true });
            fs.writeFileSync(path.join(target, "own-catalogue.json"), text);
        };

        async function writeZip(files: Record<string, string>): Promise<Buffer> {
            const zip = archiver("zip");
            const chunks: Buffer[] = [];
            zip.on("data", chunk => chunks.push(chunk));
            Object.entries(files).forEach(([name, data]) => zip.append(data, { name }));
            await zip.finalize();
            const buffer = Buffer.concat(chunks);
            fs.mkdirSync(folder(), { recursive: true });
            fs.writeFileSync(path.join(folder(), "Example-1.0.0-1.zip"), buffer);
            return buffer;
        }

        async function prepare(files: Record<string, string>, listed: Record<string, string>): Promise<number> {
            const buffer = await writeZip(files);
            writeCatalogue(JSON.stringify(createCatalogue(createVersion({
                file: { name: "Example-1.0.0-1.zip", size: buffer.length, sha256: hash("sha256", buffer) },
                contents: Object.entries(listed).map(([name, data]) => content(name, data)),
            }))));
            return (await service.merge([], version))[0].version.id;
        }

        beforeEach(() => {
            mockInstallFolder = fs.mkdtempSync(path.join(os.tmpdir(), "own-catalogue-"));
        });

        afterEach(() => {
            fs.rmSync(mockInstallFolder, { recursive: true });
        });

        it("changes nothing without a file", async () => {
            const beatMods = [createBeatMod(1, "A")];

            expect(await service.merge(beatMods, version)).toBe(beatMods);
            expect(await service.getNotice(version)).toEqual({ blocked: [] });
        });

        it("reads the mods for the store of the instance", async () => {
            writeCatalogue(JSON.stringify(createCatalogue(createVersion({ platforms: ["oculus"] }))));

            expect(await service.merge([], version)).toEqual([]);
            expect(await service.merge([], { ...version, oculus: true })).toHaveLength(1);
            expect(await service.merge([], { ...version, metadata: { id: "", store: BsStore.OCULUS } })).toHaveLength(1);
        });

        it("prefers the folder of the user over the one that came with the app", async () => {
            writeCatalogue(JSON.stringify(createCatalogue(createVersion())), path.join(mockInstallFolder, "assets", "own-mods"));
            expect((await service.merge([], version))[0].version.modVersion).toBe("1.0.0");

            writeCatalogue(JSON.stringify(createCatalogue(createVersion({ version: "2.0.0" }))));
            expect((await service.merge([], version))[0].version.modVersion).toBe("2.0.0");
        });

        it("reports a damaged file and keeps the mods from BeatMods", async () => {
            writeCatalogue("{");
            const beatMods = [createBeatMod(1, "A")];

            expect(await service.merge(beatMods, version)).toBe(beatMods);
            expect((await service.getNotice(version)).error).toBeTruthy();
        });

        it("recognises installed files, as the newest build that has them", async () => {
            writeCatalogue(JSON.stringify(createCatalogue(createVersion({ revision: 2 }), createVersion({ revision: 1 }))));

            expect((await service.findByMd5(hash("md5", "dll"))).own.revision).toBe(2);
            expect(await service.findByMd5(hash("md5", "other"))).toBeUndefined();
        });

        it("opens a zip that matches the catalogue", async () => {
            const id = await prepare({ "Plugins/Example.dll": "dll" }, { "Plugins/Example.dll": "dll" });
            const zip = await service.openArchive(id);
            const target = path.join(mockInstallFolder, "game");
            await zip.extract(target);
            zip.close();

            expect(fs.readFileSync(path.join(target, "Plugins/Example.dll"), "utf8")).toBe("dll");
        });

        it.each([
            ["an additional file", { "Plugins/Example.dll": "dll", "winhttp.dll": "x" }, { "Plugins/Example.dll": "dll" }, "not in the catalogue"],
            ["a missing file", { "Plugins/Example.dll": "dll" }, { "Plugins/Example.dll": "dll", "Libs/B.dll": "b" }, "lacks Libs/B.dll"],
            ["other content", { "Plugins/Example.dll": "changed" }, { "Plugins/Example.dll": "dll" }, "does not match the catalogue"],
        ])("refuses a zip with %s", async (_name, files, listed, message) => {
            const id = await prepare(files, listed);
            await expect(service.openArchive(id)).rejects.toThrow(message);
        });

        it("refuses a zip that was exchanged, and builds it does not know", async () => {
            const id = await prepare({ "Plugins/Example.dll": "dll" }, { "Plugins/Example.dll": "dll" });
            await writeZip({ "Plugins/Example.dll": "evil" });

            await expect(service.openArchive(id)).rejects.toThrow("damaged or was changed");
            await expect(service.openArchive(5)).rejects.toThrow("no longer in our own catalogue");
        });
    });

    describe("interface", () => {
        const render = (element: React.ReactElement) => JSON.stringify(TestRenderer.create(element).toJSON());
        const messages = (notice: OwnCatalogueNotice) => render(React.createElement(OwnCatalogueMessages, { notice }));

        it("says nothing if there is nothing to say", () => {
            expect(messages(null)).toBe("null");
            expect(messages({ blocked: [] })).toBe("null");
        });

        it("shows errors and blocked mods", () => {
            expect(messages({ blocked: [], error: "schema must be 1" })).toContain("schema must be 1");
            expect(messages({ blocked: [{ name: "Vivify", version: "1.1.1", notes: "Needs a rewrite" }] })).toContain("Needs a rewrite");
        });

        it("only marks a mod as good after a test in the game", () => {
            const { own } = candidates([{ id: "A" }])[0].full.version;

            expect(render(React.createElement(OwnModBadge, { own }))).toContain("untested");
            expect(render(React.createElement(OwnModBadge, { own: { ...own, gameTest: "passed" } }))).not.toContain("Ours, untested");
        });
    });
});
