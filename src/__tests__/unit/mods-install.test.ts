import fs from "fs";
import os from "os";
import path from "path";
import { lastValueFrom, of } from "rxjs";
import { BsModsManagerService } from "main/services/mods/bs-mods-manager.service";
import { isNewestIpaBackupOutdated, setAsideIpaBackups } from "main/services/mods/ipa-backups.helpers";
import { fetchAhead } from "shared/helpers/fetch-ahead.helpers";
import { BbmFullMod } from "shared/models/mods/mod.interface";

const mockOpenArchive = jest.fn();
let mockGame: string;

jest.mock("electron", () => ({ app: { getPath: () => "", getAppPath: () => "" } }));
jest.mock("electron-log", () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }));
jest.mock("main/constants", () => ({ BS_EXECUTABLE: "Beat Saber.exe", IS_FLATPAK: false }));
jest.mock("main/services/bs-local-version.service", () => ({ BSLocalVersionService: { getInstance: () => ({ getVersionPath: async () => mockGame }) } }));
jest.mock("main/services/linux.service", () => ({ LinuxService: { getInstance: () => ({}) } }));
jest.mock("main/services/steam.service", () => ({ SteamService: { getInstance: () => ({}) } }));
jest.mock("main/services/request.service", () => ({ RequestService: { getInstance: () => ({ downloadBuffer: () => of({ data: null }) }) } }));
jest.mock("main/services/mods/beat-mods-api.service", () => ({ BeatModsApiService: { getInstance: () => ({ MODS_REPO_URL: "https://beatmods.com" }) } }));
jest.mock("main/services/mods/own-catalogue.service", () => ({ OwnCatalogueService: { getInstance: () => ({ openArchive: mockOpenArchive }) } }));

const createMod = (name: string, own = true) => ({ mod: { name }, version: { id: 1, modVersion: "1.0.0", contentHashes: [], own: own ? {} : undefined } }) as unknown as BbmFullMod;

describe("installing mods", () => {
    const service = BsModsManagerService.getInstance();
    const version = { BSVersion: "1.47.0" };

    beforeEach(() => {
        mockGame = fs.mkdtempSync(path.join(os.tmpdir(), "mods-install-"));
        mockOpenArchive.mockReset();
    });

    afterEach(() => {
        fs.rmSync(mockGame, { recursive: true });
    });

    it("installs into the pending folder and closes the zip", async () => {
        const zip = { extract: jest.fn().mockResolvedValue([]), close: jest.fn() };
        mockOpenArchive.mockResolvedValue(zip);

        await expect(lastValueFrom(service.installMods([createMod("A")], version))).resolves.toEqual({ current: 1, total: 1 });
        expect(zip.extract).toHaveBeenCalledWith(path.join(mockGame, "IPA/Pending"));
        expect(zip.close).toHaveBeenCalledTimes(1);
    });

    it("installs the rest if one mod fails, and says which one failed and why", async () => {
        const zip = { extract: jest.fn().mockResolvedValue([]), close: jest.fn() };
        mockOpenArchive.mockRejectedValueOnce(new Error("A.zip is damaged")).mockResolvedValue(zip);

        await expect(lastValueFrom(service.installMods([createMod("A"), createMod("B"), createMod("C", false)], version)))
            .rejects.toThrow("Not installed: A: A.zip is damaged; C: Download failed");
        expect(zip.extract).toHaveBeenCalledTimes(1);
    });
});

describe("BSIPA backups", () => {
    const at = (year: number) => new Date(`${year}-06-01T00:00:00Z`);
    const backup = () => path.join(mockGame, "IPA", "Backups", "Beat Saber", "2025.12.01");

    beforeEach(() => {
        mockGame = fs.mkdtempSync(path.join(os.tmpdir(), "ipa-backups-"));
        fs.mkdirSync(path.join(mockGame, "Beat Saber_Data"));
        fs.writeFileSync(path.join(mockGame, "Beat Saber_Data", "globalgamemanagers"), "game");
    });

    afterEach(() => {
        fs.rmSync(mockGame, { recursive: true });
    });

    const setGameTime = (time: Date) => fs.utimesSync(path.join(mockGame, "Beat Saber_Data", "globalgamemanagers"), time, time);

    it("moves backups out of reach of IPA.exe without deleting them", async () => {
        fs.mkdirSync(backup(), { recursive: true });
        fs.writeFileSync(path.join(backup(), "old.dll"), "old");

        const moved = await setAsideIpaBackups(mockGame);

        expect(fs.existsSync(path.join(mockGame, "IPA", "Backups"))).toBe(false);
        expect(fs.readFileSync(path.join(moved, "Beat Saber", "2025.12.01", "old.dll"), "utf8")).toBe("old");
        expect(await setAsideIpaBackups(mockGame)).toBeNull();
    });

    it("notices that the game was updated after the backup", async () => {
        expect(await isNewestIpaBackupOutdated(mockGame)).toBe(false);
        fs.mkdirSync(backup(), { recursive: true });

        setGameTime(at(2020));
        expect(await isNewestIpaBackupOutdated(mockGame)).toBe(false);
        setGameTime(at(2090));
        expect(await isNewestIpaBackupOutdated(mockGame)).toBe(true);
    });
});

describe("fetchAhead", () => {
    it("keeps the order, never exceeds the limit and passes errors on", async () => {
        let running = 0;
        let most = 0;
        const fetch = async (item: number) => {
            most = Math.max(most, ++running);
            await new Promise(resolve => { setTimeout(resolve, 20 - item * 3); });
            running--;
            if (item === 2) {
                throw new Error("two");
            }
            return item * 10;
        };

        const results = [];
        for await (const { result, error } of fetchAhead([0, 1, 2, 3, 4, 5], 3, fetch)) {
            results.push(error?.message ?? result);
        }

        expect(results).toEqual([0, 10, "two", 30, 40, 50]);
        expect(most).toBe(3);
    });
});
