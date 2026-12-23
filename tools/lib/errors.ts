// Tells failures a tool reports in one line (a blocked host, a missing file,
// a malformed record) from programming errors, which keep their stack trace.

// The list holds the names of the error classes, not the classes: each class
// sets `this.name` in its constructor. So this file imports none of them, and
// a library file may import it without a cycle.
const EXPECTED: readonly string[] = [
  "SourcesError",
  "LibraryError",
  "PlanError",
  // tools/lib/names.ts and tools/lib/passages.ts.
  "NamesError",
  "PassagesError",
  "FetchError",
  "HttpError",
  "BlockedHostError",
  "IncompleteDownloadError",
  "RedirectError",
  "ZipError",
  "DjvuXmlError",
  // Raised by fetch() when a request times out.
  "TimeoutError",
];

export function isExpectedError(error: unknown): error is Error {
  if (!(error instanceof Error)) return false;
  if (EXPECTED.includes(error.name)) return true;
  // fetch() reports a failed connection as TypeError("fetch failed").
  return error instanceof TypeError && error.message === "fetch failed";
}

/** One line for the user; includes the cause of a failed connection. */
export function describeError(error: Error): string {
  const cause: unknown = error.cause;
  return cause instanceof Error
    ? `${error.message} (${cause.message})`
    : error.message;
}
