// Polite HTTP for the fetch tools: one request at a time, a pause between
// requests, a generic User-Agent, retries with back-off.
//
// When the sandbox firewall blocks a host, the request fails with
// `BlockedHostError`, which names the host. The tools never work around a
// block: the owner decides whether the host is allowed.

export const USER_AGENT = "numina-source-fetch/1 (static site build tool)";

/** Pause between two requests, in milliseconds. */
export const PAUSE_MS = 1000;

const RETRY_WAITS_MS: readonly number[] = [3000, 10000, 30000];
const MAX_REDIRECTS = 6;

export class BlockedHostError extends Error {
  host: string;
  constructor(host: string, url: string, detail: string) {
    super(
      `the sandbox firewall blocks ${host} (needed for ${url}): ${detail.split("\n")[0] ?? ""}`,
    );
    this.name = "BlockedHostError";
    this.host = host;
  }
}

export class HttpError extends Error {
  status: number;
  url: string;
  constructor(status: number, url: string) {
    super(`HTTP ${status} for ${url}`);
    this.name = "HttpError";
    this.status = status;
    this.url = url;
  }
}

export interface Fetched {
  /** The address asked for. */
  url: string;
  /** The address that answered, after redirects. */
  finalUrl: string;
  contentType: string;
  body: Buffer;
}

let lastRequest = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const BLOCK_PATTERN =
  /^(Approval required for|Blocked by local rule|Blocked by org policy|Blocked by network policy)/;

async function once(
  url: string,
  timeoutMs: number,
  pauseMs: number,
): Promise<Fetched> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const wait = lastRequest + pauseMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    const response = await fetch(current, {
      redirect: "manual",
      headers: { "user-agent": USER_AGENT, accept: "*/*" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.arrayBuffer();
      if (location === null) throw new HttpError(response.status, current);
      current = new URL(location, current).toString();
      continue;
    }
    const body = Buffer.from(await response.arrayBuffer());
    if (response.status === 403) {
      const text = body.subarray(0, 400).toString("utf8");
      if (BLOCK_PATTERN.test(text)) {
        throw new BlockedHostError(new URL(current).host, url, text);
      }
    }
    if (!response.ok) throw new HttpError(response.status, current);
    return {
      url,
      finalUrl: current,
      contentType: response.headers.get("content-type") ?? "",
      body,
    };
  }
  throw new Error(`too many redirects for ${url}`);
}

/**
 * Fetches an address. Retries network errors and answers 429 and 5xx; does
 * not retry other answers (404 means "not there") or a firewall block.
 */
export async function politeGet(
  url: string,
  options: {
    timeoutMs?: number;
    log?: (line: string) => void;
    /** Pause between requests; the default is `PAUSE_MS`. */
    pauseMs?: number;
    /** Waits before each new try; the default is 3, 10 and 30 seconds. */
    retryWaitsMs?: readonly number[];
  } = {},
): Promise<Fetched> {
  const timeoutMs = options.timeoutMs ?? 300_000;
  const waits = options.retryWaitsMs ?? RETRY_WAITS_MS;
  for (let attempt = 0; ; attempt++) {
    try {
      const started = Date.now();
      const result = await once(url, timeoutMs, options.pauseMs ?? PAUSE_MS);
      options.log?.(
        `  got ${url} (${result.body.length} bytes, ${((Date.now() - started) / 1000).toFixed(1)} s)`,
      );
      return result;
    } catch (error) {
      const retryable =
        !(error instanceof BlockedHostError) &&
        (!(error instanceof HttpError) ||
          error.status === 429 ||
          error.status >= 500);
      const wait = waits[attempt];
      if (!retryable || wait === undefined) throw error;
      options.log?.(
        `  ${String(error instanceof Error ? error.message : error)}; trying again in ${wait / 1000} s`,
      );
      await sleep(wait);
    }
  }
}
