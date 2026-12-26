import { coerce, compare, gt, valid } from "semver";
import { BbmCategories, BbmFullMod, BbmPlatform, BbmStatus, BbmUserAPIResponse } from "../models/mods/mod.interface";
import {
    OWN_CATALOGUE_SCHEMA,
    OWN_CHECK_RESULTS,
    OWN_MOD_STATUSES,
    OWN_PLATFORMS,
    OwnCandidate,
    OwnCatalogue,
    OwnCatalogueMod,
    OwnCatalogueModVersion,
    OwnDependency,
    OwnPlatform,
} from "../models/mods/own-catalogue.model";

type Json = Record<string, unknown>;

const HASH_LENGTHS = { md5: 32, sha256: 64 };

function check(condition: boolean, where: string, expected: string): void {
    if (!condition) {
        throw new Error(`${where} must be ${expected}`);
    }
}

function asObject(value: unknown, where: string): Json {
    check(typeof value === "object" && value !== null && !Array.isArray(value), where, "an object");
    return value as Json;
}

function asList(value: unknown, where: string): unknown[] {
    check(Array.isArray(value), where, "a list");
    return value as unknown[];
}

function checkText(value: unknown, where: string): void {
    check(typeof value === "string" && value.trim().length > 0, where, "a text");
}

function checkOptionalText(value: unknown, where: string): void {
    check(value === undefined || typeof value === "string", where, "a text");
}

function checkOneOf(value: unknown, allowed: readonly string[], where: string): void {
    check(allowed.includes(value as string), where, `one of ${allowed.join(", ")}`);
}

function checkBeatModsId(value: unknown, where: string): void {
    check(value === undefined || (Number.isInteger(value) && (value as number) > 0), where, "a whole number from 1");
}

function checkHash(value: unknown, type: keyof typeof HASH_LENGTHS, where: string): void {
    check(typeof value === "string" && new RegExp(`^[0-9a-f]{${HASH_LENGTHS[type]}}$`).test(value), where, `a ${type} hash`);
}

function isHttpsUrl(value: unknown): boolean {
    try {
        return new URL(value as string).protocol === "https:";
    } catch {
        return false;
    }
}

const WINDOWS_DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/**
 * Only the folders a mod needs, so a wrong entry can never touch the game itself.
 * BSIPA is the exception that writes elsewhere, and we always take that one from BeatMods.
 * .url and .ini files are refused because BSIPA then stops loading every mod.
 */
export function isAllowedModPath(filePath: unknown): boolean {
    if (typeof filePath !== "string" || !/^(Plugins|Libs|UserData)\/[^\\:*?"<>|]+$/.test(filePath)) {
        return false;
    }
    const isPlainName = (name: string) => name.length > 0 && !/[. ]$/.test(name) && !WINDOWS_DEVICE.test(name);
    return filePath.split("/").every(isPlainName) && !/\.(url|ini)$/i.test(filePath);
}

function checkVersion(value: unknown, where: string): void {
    const version = asObject(value, where);

    check(typeof version.version === "string" && !!valid(version.version), `${where}.version`, "a version such as 1.2.3");
    check(Number.isInteger(version.revision) && (version.revision as number) > 0, `${where}.revision`, "a whole number from 1");
    checkOneOf(version.status, OWN_MOD_STATUSES, `${where}.status`);
    checkOptionalText(version.notes, `${where}.notes`);

    const gameVersions = asList(version.gameVersions, `${where}.gameVersions`);
    check(gameVersions.length > 0, `${where}.gameVersions`, "a list with at least one version");
    gameVersions.forEach((gameVersion, i) => checkText(gameVersion, `${where}.gameVersions[${i}]`));

    asList(version.platforms, `${where}.platforms`).forEach((platform, i) => checkOneOf(platform, OWN_PLATFORMS, `${where}.platforms[${i}]`));

    asList(version.dependencies, `${where}.dependencies`).forEach((item, i) => {
        const dependency = asObject(item, `${where}.dependencies[${i}]`);
        checkText(dependency.id, `${where}.dependencies[${i}].id`);
        checkBeatModsId(dependency.beatModsId, `${where}.dependencies[${i}].beatModsId`);
    });

    const source = asObject(version.source, `${where}.source`);
    check(isHttpsUrl(source.repository), `${where}.source.repository`, "an https address");
    check(typeof source.commit === "string" && /^[0-9a-f]{40}$/.test(source.commit), `${where}.source.commit`, "a full commit hash");

    const file = asObject(version.file, `${where}.file`);
    check(typeof file.name === "string" && /^[\w.+-]+\.zip$/.test(file.name), `${where}.file.name`, "the name of a zip file without a folder");
    check(Number.isInteger(file.size) && (file.size as number) > 0, `${where}.file.size`, "a whole number from 1");
    checkHash(file.sha256, "sha256", `${where}.file.sha256`);

    const contents = asList(version.contents, `${where}.contents`);
    check(contents.length > 0, `${where}.contents`, "a list with at least one file");
    const paths = new Set<string>();
    contents.forEach((item, i) => {
        const content = asObject(item, `${where}.contents[${i}]`);
        check(isAllowedModPath(content.path), `${where}.contents[${i}].path`, "a file in Plugins, Libs or UserData");
        checkHash(content.sha256, "sha256", `${where}.contents[${i}].sha256`);
        checkHash(content.md5, "md5", `${where}.contents[${i}].md5`);

        const key = (content.path as string).toLowerCase();
        check(!paths.has(key), `${where}.contents[${i}].path`, "unique");
        paths.add(key);
    });

    asList(version.checks, `${where}.checks`).forEach((item, i) => {
        const result = asObject(item, `${where}.checks[${i}]`);
        checkText(result.gameVersion, `${where}.checks[${i}].gameVersion`);
        checkOneOf(result.compatCheck, OWN_CHECK_RESULTS, `${where}.checks[${i}].compatCheck`);
        checkOneOf(result.gameTest, OWN_CHECK_RESULTS, `${where}.checks[${i}].gameTest`);
    });
}

/** Rejects the whole file at the first mistake, so a damaged catalogue is never used in part. */
export function parseOwnCatalogue(text: string): OwnCatalogue {
    // PowerShell 5 and some editors put a byte order mark in front, which JSON.parse refuses
    const catalogue = asObject(JSON.parse(text.replace(/^\uFEFF/, "")), "catalogue");
    check(catalogue.schema === OWN_CATALOGUE_SCHEMA, "schema", `${OWN_CATALOGUE_SCHEMA}`);

    const ids = new Set<string>();
    asList(catalogue.mods, "mods").forEach((item, i) => {
        const where = `mods[${i}]`;
        const mod = asObject(item, where);
        checkText(mod.id, `${where}.id`);
        checkText(mod.name, `${where}.name`);
        checkText(mod.license, `${where}.license`);
        checkOptionalText(mod.summary, `${where}.summary`);
        checkBeatModsId(mod.beatModsId, `${where}.beatModsId`);
        check(mod.pinned === undefined || typeof mod.pinned === "boolean", `${where}.pinned`, "true or false");
        check(mod.category === undefined || Object.values(BbmCategories).includes(mod.category as BbmCategories), `${where}.category`, "a known category");
        if (mod.authors !== undefined) {
            asList(mod.authors, `${where}.authors`).forEach((author, j) => checkText(author, `${where}.authors[${j}]`));
        }

        const id = (mod.id as string).toLowerCase();
        check(!ids.has(id), `${where}.id`, "unique");
        ids.add(id);

        asList(mod.versions, `${where}.versions`).forEach((version, j) => checkVersion(version, `${where}.versions[${j}]`));
    });

    return catalogue as unknown as OwnCatalogue;
}

/**
 * BeatMods identifies mods by positive numbers, and the rest of the app relies on that.
 * Ours get negative ones, so the two can never collide. The same text always gives the same number (FNV-1a).
 */
export function ownNumericId(text: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
    }
    return -(hash >>> 0) - 1;
}

/** Positive if `a` is newer. The revision decides between builds of the same version. */
export function compareOwnVersions(a: Pick<OwnCatalogueModVersion, "version" | "revision">, b: Pick<OwnCatalogueModVersion, "version" | "revision">): number {
    return compare(a.version, b.version) || a.revision - b.revision;
}

function toUser(name: string): BbmUserAPIResponse {
    return { id: ownNumericId(name), username: name, displayName: name, githubId: "", sponsorUrl: "", bio: "" };
}

export function toFullMod(mod: OwnCatalogueMod, version: OwnCatalogueModVersion, gameVersion?: string): BbmFullMod {
    const modId = mod.beatModsId ?? ownNumericId(mod.id.toLowerCase());
    const authors = (mod.authors ?? []).map(toUser);
    const result = version.checks.find(item => item.gameVersion === gameVersion);

    return {
        mod: {
            id: modId,
            name: mod.name,
            summary: mod.summary ?? "",
            description: "",
            gameName: "BeatSaber",
            category: mod.category ?? BbmCategories.Other,
            authors,
            status: BbmStatus.Unverified,
            iconFileName: "",
            gitUrl: version.source.repository,
            lastApprovedById: null,
            lastUpdatedById: null,
            createdAt: new Date(0),
            updatedAt: new Date(0),
        },
        version: {
            id: ownNumericId(`${mod.id.toLowerCase()}@${version.version}#${version.revision}`),
            modId,
            author: authors[0] ?? null,
            modVersion: version.version,
            platform: BbmPlatform.UniversalPC,
            zipHash: "",
            status: BbmStatus.Unverified,
            dependencies: [],
            contentHashes: version.contents.map(content => ({ path: content.path, hash: content.md5 })),
            supportedGameVersions: [],
            downloadCount: 0,
            fileSize: version.file.size,
            own: {
                id: mod.id,
                revision: version.revision,
                status: version.status,
                license: mod.license,
                notes: version.notes,
                commit: version.source.commit,
                compatCheck: result?.compatCheck ?? "untested",
                gameTest: result?.gameTest ?? "untested",
                missingDependencies: [],
            },
        },
    };
}

function getVersionsForGame(mod: OwnCatalogueMod, gameVersion: string, platform: OwnPlatform): OwnCatalogueModVersion[] {
    return mod.versions.filter(version => version.gameVersions.includes(gameVersion) && version.platforms.includes(platform));
}

/** The best version of each mod that may be installed */
export function getOwnCandidates(catalogue: OwnCatalogue, gameVersion: string, platform: OwnPlatform): OwnCandidate[] {
    return catalogue.mods.flatMap(mod => {
        const usable = getVersionsForGame(mod, gameVersion, platform).filter(version => version.status !== "blocked");
        if (!usable.length) {
            return [];
        }
        const version = usable.reduce((a, b) => compareOwnVersions(b, a) > 0 ? b : a);
        return [{ mod, version, full: toFullMod(mod, version, gameVersion) }];
    });
}

/** Mods that only have blocked versions for this game */
export function getBlockedOwnMods(catalogue: OwnCatalogue, gameVersion: string, platform: OwnPlatform) {
    return catalogue.mods.flatMap(mod => {
        const versions = getVersionsForGame(mod, gameVersion, platform);
        if (!versions.length || versions.some(version => version.status !== "blocked")) {
            return [];
        }
        const version = versions.reduce((a, b) => compareOwnVersions(b, a) > 0 ? b : a);
        return [{ name: mod.name, version: version.version, notes: version.notes ?? "" }];
    });
}

// BeatMods sometimes writes names differently from the ID, such as "BetterSongList PlayCount Sort"
const normalise = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, "");

function isOfficialNewer(official: BbmFullMod, ours: OwnCandidate): boolean {
    const [theirs, own] = [coerce(official.version.modVersion), coerce(ours.version.version)];
    return !!theirs && !!own && gt(theirs, own);
}

/**
 * Puts our mods into the list from BeatMods. Ours replaces the BeatMods entry of the same mod, except if the
 * official version is higher: then somebody has done the update for this game version, and ours is outdated.
 * Everything that depends on a replaced entry is pointed to ours.
 */
export function mergeOwnMods(beatMods: BbmFullMod[], candidates: OwnCandidate[]): BbmFullMod[] {
    const officialById = new Map(beatMods.map(mod => [mod.mod.id, mod]));
    const ownByModId = new Map<number, OwnCandidate>();
    const redirects = new Map<number, number>();

    for (const candidate of candidates) {
        const official = officialById.get(candidate.full.mod.id);
        if (official && !candidate.mod.pinned && isOfficialNewer(official, candidate)) {
            continue;
        }
        if (official) {
            redirects.set(official.version.id, candidate.full.version.id);
        }
        ownByModId.set(candidate.full.mod.id, candidate);
    }

    const official = beatMods
        .filter(mod => !ownByModId.has(mod.mod.id))
        .map(mod => ({
            ...mod,
            version: { ...mod.version, dependencies: (mod.version.dependencies ?? []).map(id => redirects.get(id) ?? id) },
        }));

    const own = Array.from(ownByModId.values());
    const versionIds = new Map<string, number>();
    official.forEach(mod => versionIds.set(normalise(mod.mod.name), mod.version.id));
    own.forEach(({ mod, full }) => versionIds.set(normalise(mod.id), full.version.id));
    const versionIdByModId = new Map([...official, ...own.map(({ full }) => full)].map(mod => [mod.mod.id, mod.version.id]));

    const findDependency = ({ id, beatModsId }: OwnDependency): number | undefined => (
        versionIdByModId.get(beatModsId) ?? versionIds.get(normalise(id))
    );

    const resolved = own.map(({ full, version }) => {
        const missing = version.dependencies.filter(dependency => findDependency(dependency) === undefined);
        return {
            ...full,
            version: {
                ...full.version,
                dependencies: version.dependencies.map(findDependency).filter(id => id !== undefined),
                own: { ...full.version.own, missingDependencies: missing.map(({ id }) => id) },
            },
        };
    });

    return [...official, ...resolved];
}
