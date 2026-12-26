import fs from "fs";
import os from "os";
import path from "path";
import React from "react";
import TestRenderer from "react-test-renderer";
import { OwnCatalogueService } from "main/services/mods/own-catalogue.service";
import { OwnCatalogueList } from "renderer/components/version-viewer/slides/mods/own-catalogue-section.component";
import { getOwnModsForGame, parseOwnCatalogue } from "shared/helpers/own-catalogue.helpers";
import { BsStore } from "shared/models/bs-store.enum";
import { OwnCatalogueModVersion, OwnCatalogueResult } from "shared/models/mods/own-catalogue.model";

let mockInstallFolder: string;

jest.mock("electron-log", () => ({ error: jest.fn() }));
jest.mock("main/services/installation-location.service", () => ({
    InstallationLocationService: { getInstance: () => ({ installationDirectory: () => mockInstallFolder }) },
}));
jest.mock("renderer", () => ({ logRenderError: jest.fn() }));
jest.mock("renderer/services/bs-mods-manager.service", () => ({ BsModsManagerService: {} }));
jest.mock("renderer/hooks/use-service.hook", () => ({ useService: () => ({}) }));
jest.mock("renderer/services/link-opener.service", () => ({ LinkOpenerService: {} }));

function createVersion(changes: Partial<OwnCatalogueModVersion> = {}): OwnCatalogueModVersion {
    return {
        version: "1.0.0",
        revision: 1,
        gameVersions: ["1.47.0"],
        platforms: ["steam", "oculus"],
        status: "offered",
        source: { repository: "https://github.com/example/mod", commit: "0123456789abcdef0123456789abcdef01234567" },
        checks: [{ gameVersion: "1.47.0", compatCheck: "passed", gameTest: "untested" }],
        ...changes,
    };
}

function createCatalogue(...versions: unknown[]) {
    return { schema: 1, mods: [{ id: "Example", name: "Example mod", license: "MIT", versions }] };
}

const parse = (value: unknown) => parseOwnCatalogue(JSON.stringify(value));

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
        ])("rejects %s and says where", (_name, value, message) => {
            expect(() => parse(value)).toThrow(message);
        });

        it("rejects the same mod twice, ignoring upper and lower case", () => {
            const catalogue = createCatalogue(createVersion());
            const [mod] = catalogue.mods;

            expect(() => parse({ ...catalogue, mods: [mod, { ...mod, id: "EXAMPLE" }] })).toThrow("mods[1].id must be unique");
        });
    });

    describe("choosing the version for a game", () => {
        const choose = (...versions: OwnCatalogueModVersion[]) => getOwnModsForGame(parse(createCatalogue(...versions)), "1.47.0", "steam");

        it("leaves out mods for other game versions or platforms", () => {
            expect(choose(createVersion({ gameVersions: ["1.40.8"] }), createVersion({ platforms: ["oculus"] }))).toEqual([]);
        });

        it("takes the highest version, then the highest revision", () => {
            const [mod] = choose(
                createVersion({ version: "1.9.0", revision: 7 }),
                createVersion({ version: "1.10.0", revision: 1 }),
                createVersion({ version: "1.10.0", revision: 2 }),
            );

            expect(mod).toMatchObject({ version: "1.10.0", revision: 2 });
        });

        it("shows a blocked version only if there is no other", () => {
            const blocked = createVersion({ version: "2.0.0", status: "blocked" });

            expect(choose(blocked, createVersion())[0].version).toBe("1.0.0");
            expect(choose(blocked)[0].status).toBe("blocked");
        });

        it("only uses check results of the same game version", () => {
            const [mod] = choose(createVersion({
                gameVersions: ["1.46.0", "1.47.0"],
                checks: [{ gameVersion: "1.46.0", compatCheck: "passed", gameTest: "passed" }],
            }));

            expect(mod).toMatchObject({ compatCheck: "untested", gameTest: "untested" });
        });
    });

    describe("service", () => {
        const service = OwnCatalogueService.getInstance();
        const writeCatalogue = (text: string) => fs.writeFileSync(path.join(mockInstallFolder, "own-catalogue.json"), text);

        beforeEach(() => {
            mockInstallFolder = fs.mkdtempSync(path.join(os.tmpdir(), "own-catalogue-"));
        });

        afterEach(() => {
            fs.rmSync(mockInstallFolder, { recursive: true });
        });

        it("returns nothing and no error without a file", async () => {
            expect(await service.getMods({ BSVersion: "1.47.0" })).toEqual({ mods: [] });
        });

        it("reads the mods for the store of the instance", async () => {
            writeCatalogue(JSON.stringify(createCatalogue(createVersion({ platforms: ["oculus"] }))));

            expect((await service.getMods({ BSVersion: "1.47.0" })).mods).toEqual([]);
            expect((await service.getMods({ BSVersion: "1.47.0", oculus: true })).mods).toHaveLength(1);
            expect((await service.getMods({ BSVersion: "1.47.0", metadata: { id: "", store: BsStore.OCULUS } })).mods).toHaveLength(1);
        });

        it("reports a damaged file instead of failing", async () => {
            writeCatalogue("{");

            const result = await service.getMods({ BSVersion: "1.47.0" });

            expect(result.mods).toEqual([]);
            expect(result.error).toBeTruthy();
        });
    });

    describe("list", () => {
        const render = (result: OwnCatalogueResult) => JSON.stringify(TestRenderer.create(React.createElement(OwnCatalogueList, { result })).toJSON());

        it("stays hidden without a catalogue", () => {
            expect(render(null)).toBe("null");
            expect(render({ mods: [] })).toBe("null");
        });

        it("shows name, build and check results", () => {
            const text = render({ mods: getOwnModsForGame(parse(createCatalogue(createVersion())), "1.47.0", "steam") });

            expect(text).toContain("Example mod");
            expect(text).toContain("offered, compatibility check: passed, in the game: untested");
            expect(text).toContain("0123456");
        });

        it("shows why the file could not be used", () => {
            expect(render({ mods: [], error: "schema must be 1" })).toContain("schema must be 1");
        });
    });
});
