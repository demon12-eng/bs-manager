import identity from "./app-identity.json";

export const APP_NAME = identity.name;
/** Off until we publish releases of our own. Without this, the app would replace itself with the original one. */
export const UPDATES_ENABLED: boolean = identity.updatesEnabled;

/** Community and wiki of BS Manager, which this app is based on */
export const DISCORD_URL = "https://discord.gg/uSqbHVpKdV";
export const GITHUB_URL = identity.repository;
