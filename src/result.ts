/** The outcome of an operation that is expected to fail sometimes. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
