import protobuf from "protobufjs";
import { RawSongDetails, UploadersList } from "./raw-song-details-cache.model";
import { RawSongDetailsDeserializer } from "./raw-song-details-deserializer.class";
import { SongDetails } from "./song-details-cache.model";

const HEX = "0123456789abcdef";
const WIRE_TYPE_BYTES = 2;

/**
 * The details of every song on BeatSaver, left in their packed form.
 *
 * Unpacking all of them takes hundreds of megabytes, but only the few that the user has are ever looked at.
 * So this only notes where each song starts, and unpacks a song when it is asked for.
 *
 * The field numbers are those of assets/proto/song_details_cache_v1.proto.
 */
export class PackedSongDetails {
    private readonly songType: protobuf.Type;
    private readonly byHash = new Map<string, number>();
    private readonly byId = new Map<number, number>();

    public constructor(root: protobuf.Root, private readonly buffer: Uint8Array) {
        this.songType = root.lookupType("SongDetails");
        const uploadersType = root.lookupType("UploadersList");

        let uploaders: UploadersList = { names: [], ids: [] };
        const difficultyLabels: string[] = [];

        const reader = protobuf.Reader.create(buffer);
        while (reader.pos < reader.len) {
            const start = reader.pos;
            const tag = reader.uint32();
            const field = tag >>> 3;

            if (field === 1) {
                this.indexSong(reader, start);
            } else if (field === 4) {
                uploaders = uploadersType.toObject(uploadersType.decode(reader, reader.uint32()), { arrays: true }) as UploadersList;
            } else if (field === 5) {
                difficultyLabels.push(reader.string());
            } else {
                reader.skipType(tag & 7);
            }
        }

        RawSongDetailsDeserializer.setUploadersList(uploaders);
        RawSongDetailsDeserializer.setDifficultyLabels(difficultyLabels);
    }

    public get size(): number {
        return this.byHash.size;
    }

    public getByHash(hash: string): SongDetails | undefined {
        return this.unpack(this.byHash.get(hash.toLowerCase()));
    }

    /** @param id the key of the map on BeatSaver, a hexadecimal number */
    public getById(id: string): SongDetails | undefined {
        return /^[0-9a-f]+$/i.test(id) ? this.unpack(this.byId.get(Number.parseInt(id, 16))) : undefined;
    }

    /** Reads only the id and the hash of the song, and moves on to the next one */
    private indexSong(reader: protobuf.Reader, start: number): void {
        const length = reader.uint32();
        const end = reader.pos + length;
        let id = 0;
        let hash = "";

        while (reader.pos < end) {
            const tag = reader.uint32();
            const field = tag >>> 3;

            if (field === 1) {
                id = reader.uint32();
            } else if (field === 2 && (tag & 7) === WIRE_TYPE_BYTES) {
                const hashLength = reader.uint32();
                const hashEnd = reader.pos + hashLength;
                while (reader.pos < hashEnd) {
                    hash += HEX[reader.uint32()];
                }
            } else if (field === 2) {
                hash += HEX[reader.uint32()];
            } else {
                // The fields are stored in order, so nothing of interest follows
                break;
            }
        }

        reader.pos = end;
        // Building a string piece by piece leaves a chain of small ones in memory, this makes it a single one
        this.byHash.set(Buffer.from(hash, "latin1").toString("latin1"), start);
        this.byId.set(id, start);
    }

    private unpack(start: number | undefined): SongDetails | undefined {
        if (start === undefined) {
            return undefined;
        }

        const reader = protobuf.Reader.create(this.buffer);
        reader.pos = start;
        reader.uint32(); // the tag, always that of a song
        const message = this.songType.decode(reader, reader.uint32());
        return RawSongDetailsDeserializer.deserialize(this.songType.toObject(message) as RawSongDetails);
    }
}
