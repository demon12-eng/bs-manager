import path from "path";
import { pathExists, readFile } from "fs-extra";
import log from "electron-log";
import { BSVersion } from "shared/bs-version.interface";
import { BsStore } from "shared/models/bs-store.enum";
import { OwnCatalogueResult } from "shared/models/mods/own-catalogue.model";
import { getOwnModsForGame, parseOwnCatalogue } from "shared/helpers/own-catalogue.helpers";
import { InstallationLocationService } from "../installation-location.service";

/** Reads our own mod catalogue from a local file. Only lists mods, it does not install anything. */
export class OwnCatalogueService {
    private static instance: OwnCatalogueService;

    public static getInstance(): OwnCatalogueService {
        if (!OwnCatalogueService.instance) {
            OwnCatalogueService.instance = new OwnCatalogueService();
        }
        return OwnCatalogueService.instance;
    }

    private readonly FILE_NAME = "own-catalogue.json";

    private readonly installLocation: InstallationLocationService;

    private constructor() {
        this.installLocation = InstallationLocationService.getInstance();
    }

    public async getMods(version: BSVersion): Promise<OwnCatalogueResult> {
        const filePath = path.join(this.installLocation.installationDirectory(), this.FILE_NAME);

        try {
            if (!(await pathExists(filePath))) {
                return { mods: [] };
            }

            const catalogue = parseOwnCatalogue(await readFile(filePath, "utf-8"));
            const isOculus = version.oculus || version.metadata?.store === BsStore.OCULUS;
            return { mods: getOwnModsForGame(catalogue, version.BSVersion, isOculus ? "oculus" : "steam") };
        } catch (error) {
            log.error("Could not read our own catalogue", filePath, error);
            return { mods: [], error: (error as Error).message };
        }
    }
}
