import path from "path";
import { ensureDir, move, pathExists, readdir, stat } from "fs-extra";

const BACKUPS = path.join("IPA", "Backups");
const MOVED_BACKUPS = "IPA Backups (outdated)";
const GAME_DATA = path.join("Beat Saber_Data", "globalgamemanagers");

/**
 * IPA.exe first restores the newest backup it finds, without looking at the game version. A backup from an older
 * version then replaces files of the current one, and the game crashes at the start. Call this before BSIPA is
 * installed into a game without it: the files there are the originals, so no backup is needed to get them back.
 * The backups are moved out of its reach, not deleted. Returns their new folder, or null if there were none.
 */
export async function setAsideIpaBackups(gamePath: string, now = new Date()): Promise<string | null> {
    const backups = path.join(gamePath, BACKUPS);
    if (!(await pathExists(backups)) || !(await readdir(backups)).length) {
        return null;
    }

    const destination = path.join(gamePath, MOVED_BACKUPS, now.toISOString().replace(/[:.]/g, "-"));
    await ensureDir(path.dirname(destination));
    await move(backups, destination);
    return destination;
}

/** True if the game was updated after the newest backup was made, so restoring it would mix two versions. */
export async function isNewestIpaBackupOutdated(gamePath: string): Promise<boolean> {
    const backups = path.join(gamePath, BACKUPS, "Beat Saber");
    const gameData = path.join(gamePath, GAME_DATA);
    if (!(await pathExists(backups)) || !(await pathExists(gameData))) {
        return false;
    }

    const folders = (await readdir(backups, { withFileTypes: true })).filter(entry => entry.isDirectory());
    if (!folders.length) {
        return false;
    }

    // The names are times, and BSIPA itself also picks the newest one by name
    const newest = folders.map(folder => folder.name).sort().at(-1);
    const { birthtimeMs, mtimeMs } = await stat(path.join(backups, newest));
    // BSIPA changes the folder when it adds a file later. The time it was created is what counts, if it is known.
    const created = birthtimeMs || mtimeMs;
    return (await stat(gameData)).mtimeMs > created;
}
