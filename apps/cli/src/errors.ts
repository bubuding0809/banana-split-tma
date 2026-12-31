/** A failed command whose result is still worth showing, e.g. per-row errors. */
export class ResultError extends Error {
  constructor(
    message: string,
    readonly result: unknown
  ) {
    super(message);
  }
}
