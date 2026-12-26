// Format of our own catalogue file. docs/OWN-PLAN.md, section 4, describes all fields.
// Only the fields that are read today are listed here.

import type { BbmCategories, BbmFullMod } from "./mod.interface";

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
    /** BSIPA mod ID, never changes */
    id: string;
    name: string;
    summary?: string;
    license: string;
    authors?: string[];
    category?: BbmCategories;
    /** The BeatMods entry that ours stands in for */
    beatModsId?: number;
    /** Use ours even if BeatMods has a higher version, because ours does something the official one does not */
    pinned?: boolean;
    versions: OwnCatalogueModVersion[];
}

export interface OwnCatalogueModVersion {
    version: string;
    /** Goes up with every build of ours, because semver ignores suffixes such as "+modpack.2" */
    revision: number;
    gameVersions: string[];
    platforms: OwnPlatform[];
    dependencies: OwnDependency[];
    status: OwnModStatus;
    /** Why it is blocked, or anything else worth knowing before installing it */
    notes?: string;
    source: { repository: string; commit: string };
    file: OwnFile;
    /** Every file in the zip. Any other file is an error. */
    contents: OwnContent[];
    checks: OwnCatalogueCheck[];
}

export interface OwnDependency {
    id: string;
    beatModsId?: number;
}

export interface OwnFile {
    /** File name of the zip, in the same folder as the catalogue */
    name: string;
    size: number;
    sha256: string;
}

export interface OwnContent {
    path: string;
    sha256: string;
    /** Only to recognise installed files the same way as those from BeatMods */
    md5: string;
}

export interface OwnCatalogueCheck {
    gameVersion: string;
    compatCheck: OwnCheckResult;
    gameTest: OwnCheckResult;
}

/** What the interface needs to know about a mod of ours. Never used to decide what is written to the disk. */
export interface OwnModInfo {
    id: string;
    revision: number;
    status: OwnModStatus;
    license: string;
    notes?: string;
    commit: string;
    compatCheck: OwnCheckResult;
    gameTest: OwnCheckResult;
    /** Dependencies that neither our catalogue nor BeatMods has for this game version */
    missingDependencies: string[];
}

/** One mod of ours, reduced to the best version for one game version */
export interface OwnCandidate {
    mod: OwnCatalogueMod;
    version: OwnCatalogueModVersion;
    full: BbmFullMod;
}

export interface OwnCatalogueNotice {
    /** Mods that we have, but must not be used with this game version */
    blocked: { name: string; version: string; notes: string }[];
    /** Why the catalogue could not be used. Not set if there is none. */
    error?: string;
}
