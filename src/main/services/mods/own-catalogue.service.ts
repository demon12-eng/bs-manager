import path from "path";
import crypto from "crypto";
import { pathExists, readFile, stat } from "fs-extra";
import log from "electron-log";
import { BSVersion } from "shared/bs-version.interface";
import { BsStore } from "shared/models/bs-store.enum";
import { BbmFullMod, BbmModVersion } from "shared/models/mods/mod.interface";
import { OwnCatalogue, OwnCatalogueMod, OwnCatalogueModVersion, OwnCatalogueNotice, OwnPlatform } from "shared/models/mods/own-catalogue.model";
import { compareOwnVersions, getBlockedOwnMods, getOwnCandidates, mergeOwnMods, parseOwnCatalogue, toFullMod } from "shared/helpers/own-catalogue.helpers";
import { BsmZipExtractor } from "main/models/bsm-zip-extractor.class";
import { InstallationLocationService } from "../installation-location.service";
import { UtilsService } from "../utils.service";

type Entry = Readonly<{ mod: OwnCatalogueMod; version: OwnCatalogueModVersion; full: BbmFullMod }>;

type LoadedCatalogue = Readonly<{
    folder: string;
    /** File and time of the last change, to notice a new catalogue without reading it again */
    stamp: string;
    catalogue: OwnCatalogue;
    byVersionId: Map<number, Entry>;
    byMd5: Map<string, Entry>;
}>;

const sha256 = (buffer: Buffer): string => crypto.createHash("sha256").update(buffer).digest("hex");

/** Our own mods: a folder with own-catalogue.json and one zip per build. */
export class OwnCatalogueService {
    private static instance: OwnCatalogueService;

    public static getInstance(): OwnCatalogueService {
        if (!OwnCatalogueService.instance) {
            OwnCatalogueService.instance = new OwnCatalogueService();
        }
        return OwnCatalogueService.instance;
    }

    private readonly FOLDER = "OwnMods";
    private readonly FILE_NAME = "own-catalogue.json";

    private readonly installLocation: InstallationLocationService;
    private readonly utils: UtilsService;

    private loaded: LoadedCatalogue | null = null;
    /** The last catalogue that could not be used, so it is not read and reported again for every file */
    private failed: { stamp: string; error: Error } | null = null;

    private constructor() {
        this.installLocation = InstallationLocationService.getInstance();
        this.utils = UtilsService.getInstance();
    }

    /** The folder of the user comes first, so mods can be updated without a new version of the app. */
    private getFolders(): string[] {
        return [
            path.join(this.installLocation.installationDirectory(), this.FOLDER),
            this.utils.getAssetsPath("own-mods"),
        ];
    }

    /** Null without a catalogue. Fails if there is one that cannot be used. */
    private async load(): Promise<LoadedCatalogue | null> {
        for (const folder of this.getFolders()) {
            const filePath = path.join(folder, this.FILE_NAME);
            if (!(await pathExists(filePath))) {
                continue;
            }

            const { mtimeMs, size } = await stat(filePath);
            const stamp = `${filePath}|${mtimeMs}|${size}`;
            if (this.failed?.stamp === stamp) {
                throw this.failed.error;
            }
            if (this.loaded?.stamp !== stamp) {
                try {
                    this.loaded = this.index(folder, stamp, parseOwnCatalogue(await readFile(filePath, "utf-8")));
                } catch (error) {
                    log.error("Could not use our own catalogue", filePath, error);
                    this.failed = { stamp, error: error as Error };
                    throw error;
                }
            }
            return this.loaded;
        }

        return null;
    }

    private index(folder: string, stamp: string, catalogue: OwnCatalogue): LoadedCatalogue {
        const byVersionId = new Map<number, Entry>();
        const byMd5 = new Map<string, Entry>();

        for (const mod of catalogue.mods) {
            for (const version of mod.versions) {
                const entry: Entry = { mod, version, full: toFullMod(mod, version) };
                if (byVersionId.has(entry.full.version.id)) {
                    throw new Error(`${mod.id} ${version.version} (build ${version.revision}) is listed twice`);
                }
                byVersionId.set(entry.full.version.id, entry);

                for (const { md5 } of version.contents) {
                    // Two builds can share a file that did not change. The newer one is the better guess.
                    const other = byMd5.get(md5);
                    if (!other || (other.mod === mod && compareOwnVersions(version, other.version) > 0)) {
                        byMd5.set(md5, entry);
                    }
                }
            }
        }

        return { folder, stamp, catalogue, byVersionId, byMd5 };
    }

    private async loadOrNull(): Promise<LoadedCatalogue | null> {
        return this.load().catch((): null => null);
    }

    private getPlatform(version: BSVersion): OwnPlatform {
        return version.oculus || version.metadata?.store === BsStore.OCULUS ? "oculus" : "steam";
    }

    /** Problems the user should see: an unusable catalogue and mods we advise against */
    public async getNotice(version: BSVersion): Promise<OwnCatalogueNotice> {
        try {
            const loaded = await this.load();
            return { blocked: loaded ? getBlockedOwnMods(loaded.catalogue, version.BSVersion, this.getPlatform(version)) : [] };
        } catch (error) {
            return { blocked: [], error: (error as Error).message };
        }
    }

    /** Adds our mods to those from BeatMods. Without a usable catalogue the list stays as it is. */
    public async merge(beatMods: BbmFullMod[], version: BSVersion): Promise<BbmFullMod[]> {
        const loaded = await this.loadOrNull();
        if (!loaded) {
            return beatMods;
        }
        return mergeOwnMods(beatMods, getOwnCandidates(loaded.catalogue, version.BSVersion, this.getPlatform(version)));
    }

    public async findByMd5(md5: string): Promise<BbmModVersion | undefined> {
        return (await this.loadOrNull())?.byMd5.get(md5)?.full.version;
    }

    /**
     * Opens the zip of one of our mods, after checking the zip and every file in it against the catalogue.
     * Everything comes from the catalogue here. Nothing the interface sends is trusted, except which mod is meant.
     */
    public async openArchive(versionId: number): Promise<BsmZipExtractor> {
        const loaded = await this.load();
        const entry = loaded?.byVersionId.get(versionId);
        if (!entry) {
            throw new Error("This build is no longer in our own catalogue");
        }

        const { file, contents } = entry.version;
        const buffer = await readFile(path.join(loaded.folder, file.name));
        if (buffer.length !== file.size || sha256(buffer) !== file.sha256) {
            throw new Error(`${file.name} is damaged or was changed`);
        }

        const zip = await BsmZipExtractor.fromBuffer(buffer);
        try {
            const expected = new Map(contents.map(content => [content.path, content.sha256]));
            for await (const zipEntry of zip.entries()) {
                if (zipEntry.isDirectory) {
                    continue;
                }
                if (!expected.has(zipEntry.fileName)) {
                    throw new Error(`${file.name} contains ${zipEntry.fileName}, which is not in the catalogue`);
                }
                if (sha256(await zipEntry.read()) !== expected.get(zipEntry.fileName)) {
                    throw new Error(`${zipEntry.fileName} in ${file.name} does not match the catalogue`);
                }
                expected.delete(zipEntry.fileName);
            }
            if (expected.size) {
                throw new Error(`${file.name} lacks ${Array.from(expected.keys()).join(", ")}`);
            }
            return zip;
        } catch (error) {
            zip.close();
            throw error;
        }
    }
}
