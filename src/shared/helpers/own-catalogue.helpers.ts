import { compare, valid } from "semver";
import {
    OWN_CATALOGUE_SCHEMA,
    OWN_CHECK_RESULTS,
    OWN_MOD_STATUSES,
    OWN_PLATFORMS,
    OwnCatalogue,
    OwnCatalogueModVersion,
    OwnModForGame,
    OwnPlatform,
} from "../models/mods/own-catalogue.model";

type Json = Record<string, unknown>;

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

function checkOneOf(value: unknown, allowed: readonly string[], where: string): void {
    check(allowed.includes(value as string), where, `one of ${allowed.join(", ")}`);
}

function isHttpsUrl(value: unknown): boolean {
    try {
        return new URL(value as string).protocol === "https:";
    } catch {
        return false;
    }
}

function checkVersion(value: unknown, where: string): void {
    const version = asObject(value, where);

    check(typeof version.version === "string" && !!valid(version.version), `${where}.version`, "a version such as 1.2.3");
    check(Number.isInteger(version.revision) && (version.revision as number) > 0, `${where}.revision`, "a whole number from 1");
    checkOneOf(version.status, OWN_MOD_STATUSES, `${where}.status`);

    const gameVersions = asList(version.gameVersions, `${where}.gameVersions`);
    check(gameVersions.length > 0, `${where}.gameVersions`, "a list with at least one version");
    gameVersions.forEach((gameVersion, i) => checkText(gameVersion, `${where}.gameVersions[${i}]`));

    asList(version.platforms, `${where}.platforms`).forEach((platform, i) => checkOneOf(platform, OWN_PLATFORMS, `${where}.platforms[${i}]`));

    const source = asObject(version.source, `${where}.source`);
    check(isHttpsUrl(source.repository), `${where}.source.repository`, "an https address");
    check(/^[0-9a-f]{40}$/.test(source.commit as string), `${where}.source.commit`, "a full commit hash");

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
        const mod = asObject(item, `mods[${i}]`);
        checkText(mod.id, `mods[${i}].id`);
        checkText(mod.name, `mods[${i}].name`);
        checkText(mod.license, `mods[${i}].license`);
        check(mod.summary === undefined || typeof mod.summary === "string", `mods[${i}].summary`, "a text");

        const id = (mod.id as string).toLowerCase();
        check(!ids.has(id), `mods[${i}].id`, "unique");
        ids.add(id);

        asList(mod.versions, `mods[${i}].versions`).forEach((version, j) => checkVersion(version, `mods[${i}].versions[${j}]`));
    });

    return catalogue as unknown as OwnCatalogue;
}

/** Blocked versions only win if there is nothing else, then the higher version, then the higher revision. */
function isBetter(a: OwnCatalogueModVersion, b: OwnCatalogueModVersion): boolean {
    if ((a.status === "blocked") !== (b.status === "blocked")) {
        return b.status === "blocked";
    }
    return (compare(a.version, b.version) || a.revision - b.revision) > 0;
}

export function getOwnModsForGame(catalogue: OwnCatalogue, gameVersion: string, platform: OwnPlatform): OwnModForGame[] {
    return catalogue.mods.flatMap(({ id, name, summary = "", license, versions }) => {
        const candidates = versions.filter(version => version.gameVersions.includes(gameVersion) && version.platforms.includes(platform));
        if (!candidates.length) {
            return [];
        }

        const best = candidates.reduce((a, b) => isBetter(b, a) ? b : a);
        const result = best.checks.find(item => item.gameVersion === gameVersion);

        return [{
            id,
            name,
            summary,
            license,
            version: best.version,
            revision: best.revision,
            status: best.status,
            source: best.source,
            compatCheck: result?.compatCheck ?? "untested",
            gameTest: result?.gameTest ?? "untested",
        }];
    });
}
