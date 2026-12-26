import { tryit } from "./error.helpers";

type Fetched<T, R> = Readonly<{ item: T; result: R | null; error: Error | null }>;

/**
 * Fetches several items at the same time, but hands them out in their order. It never works more than
 * `limit` items ahead, so results that nobody has used yet do not pile up in memory.
 */
export async function* fetchAhead<T, R>(items: T[], limit: number, fetch: (item: T) => Promise<R>): AsyncGenerator<Fetched<T, R>> {
    const running: Promise<Fetched<T, R>>[] = [];
    let next = 0;

    while (next < items.length || running.length) {
        while (running.length < limit && next < items.length) {
            const item = items[next++];
            running.push(Promise.resolve(tryit(() => fetch(item))).then(({ result, error }) => ({ item, result, error })));
        }
        yield await running.shift();
    }
}
