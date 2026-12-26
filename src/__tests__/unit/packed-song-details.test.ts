import path from "path";
import protobuf from "protobufjs";
import { PackedSongDetails } from "shared/models/maps/song-details-cache/packed-song-details.class";

const root = protobuf.loadSync(path.join(__dirname, "../../../assets/proto/song_details_cache_v1.proto"));
const HASH_A = "409a3f91c2b0d5e6f7081920a1b2c3d4e5f60718";
const HASH_B = "0123456789abcdef0123456789abcdef01234567";
const indices = (hash: string) => [...hash].map(char => Number.parseInt(char, 16));

function pack() {
    const type = root.lookupType("SongDetailsCache");
    return type.encode(type.fromObject({
        songs: [
            {
                idInt: 0x2f522, hashIndices: indices(HASH_A), name: "Lagtrain", duration: 250, uploaderRef: { uploaderRefIndex: 1, verified: true },
                tags: [34], ranked: true, difficulties: [{ difficulty: 5, characteristic: 1, labelIndex: 1, njsT100: 1850, npsT100: 512, offsetT100: -50, chroma: true }],
            },
            { idInt: 1, hashIndices: indices(HASH_B), name: "Second", duration: 60, uploaderRef: { uploaderRefIndex: 0 } },
        ],
        lastUpdated: 5,
        total: 2,
        uploaders: { names: ["first", "second"], ids: [10, 20] },
        difficultyLabels: ["", "Hard one"],
    })).finish();
}

describe("PackedSongDetails", () => {
    const songs = new PackedSongDetails(root, pack());

    it("finds a song by its hash, in any case", () => {
        const song = songs.getByHash(HASH_A.toUpperCase());

        expect(song).toMatchObject({ id: "2f522", hash: HASH_A, name: "Lagtrain", ranked: true, uploader: { name: "second", id: 20, verified: true } });
        expect(song.difficulties).toHaveLength(1);
        expect(song.difficulties[0]).toMatchObject({ label: "Hard one", njs: 18.5, nps: 5.12, offset: -0.5, chroma: true });
    });

    it("finds a song by its BeatSaver key, in any case", () => {
        expect(songs.getById("2F522")?.name).toBe("Lagtrain");
        expect(songs.getById("1")?.name).toBe("Second");
    });

    it("returns nothing for unknown or invalid keys", () => {
        expect(songs.size).toBe(2);
        expect(songs.getByHash("ffff")).toBeUndefined();
        expect(songs.getById("999")).toBeUndefined();
        expect(songs.getById("1 or so")).toBeUndefined();
        expect(songs.getById("")).toBeUndefined();
    });

    it("rejects a damaged file", () => {
        expect(() => new PackedSongDetails(root, pack().subarray(0, 40))).toThrow();
    });
});
