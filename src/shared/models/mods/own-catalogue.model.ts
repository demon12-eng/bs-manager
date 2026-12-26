// Format of our own catalogue file. docs/OWN-PLAN.md, section 4, describes all fields.
// Only the fields that are read today are listed here.

export const OWN_CATALOGUE_SCHEMA = 1;

export const OWN_MOD_STATUSES = ["testing", "offered", "blocked"] as const;
export const OWN_CHECK_RESULTS = ["passed", "failed", "untested"] as const;
export const OWN_PLATFORMS = ["steam", "oculus"] as const;

export type OwnModStatus = typeof OWN_MOD_STATUSES[number];
export type OwnCheckResult = typeof OWN_CHECK_RESULTS[number];
export type OwnPlatform = typeof OWN_PLATFORMS[number];

export interface OwnCatalogue {
    schema: typeof OWN_CATALOGUE_SCHEMA;
    mods: OwnCatalogueMod[];
}

export interface OwnCatalogueMod {
    id: string;
    name: string;
    summary?: string;
    license: string;
    versions: OwnCatalogueModVersion[];
}

export interface OwnCatalogueModVersion {
    version: string;
    /** Goes up with every build of ours, because semver ignores suffixes such as "+modpack.2" */
    revision: number;
    gameVersions: string[];
    platforms: OwnPlatform[];
    status: OwnModStatus;
    source: { repository: string; commit: string };
    checks: OwnCatalogueCheck[];
}

export interface OwnCatalogueCheck {
    gameVersion: string;
    compatCheck: OwnCheckResult;
    gameTest: OwnCheckResult;
}

/** One catalogue mod, reduced to the best version for one game version */
export interface OwnModForGame {
    id: string;
    name: string;
    summary: string;
    license: string;
    version: string;
    revision: number;
    status: OwnModStatus;
    source: OwnCatalogueModVersion["source"];
    compatCheck: OwnCheckResult;
    gameTest: OwnCheckResult;
}

export interface OwnCatalogueResult {
    mods: OwnModForGame[];
    /** Why the file could not be used. Not set if there is no catalogue file. */
    error?: string;
}
