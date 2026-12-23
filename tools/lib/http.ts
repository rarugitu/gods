// Polite HTTP for the fetch tools: one request at a time, a pause between
// requests, a generic User-Agent, retries with back-off.
//
// Small answers are read into memory (`politeGet`). Large files are written
// to disk as they arrive (`politeDownload`), so that a text file of 100 MB or
// more is never held in memory as one piece.
//
// A redirect is followed only to the host that was asked or to a host under
// it (`redirectProblem`); any other fails with `RedirectError`.
//
// When the sandbox firewall blocks a host, the request fails with
// `BlockedHostError`, which names the host. The tools never work around a
// block: the owner decides whether the host is allowed.

import { createWriteStream, renameSync, rmSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";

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

/** A download that ended before the announced length had arrived. */
export class IncompleteDownloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IncompleteDownloadError";
  }
}

/** A redirect the tools do not follow, or too many of them. */
export class RedirectError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RedirectError";
  }
}

/**
 * Says why a redirect from the address that was asked for may not be
 * followed; null if it may. A scan library sends its files from its own
 * hosts (archive.org answers from dn….archive.org), so a redirect is followed
 * only to the host that was asked or to a host under it, and never from
 * https to an address without it.
 */
export function redirectProblem(asked: string, target: string): string | null {
  const from = new URL(asked);
  const to = new URL(target);
  if (to.protocol !== "https:" && to.protocol !== from.protocol) {
    return `it leaves ${from.protocol}// for ${to.protocol}//`;
  }
  const [home, host] = [from.hostname.toLowerCase(), to.hostname.toLowerCase()];
  if (host !== home && !host.endsWith(`.${home}`)) {
    return `${host} is not ${home} or a host under it`;
  }
  return null;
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

/** Follows redirects and returns the first answer that is not one. */
async function open(
  url: string,
  timeoutMs: number,
  pauseMs: number,
): Promise<{ response: Response; finalUrl: string }> {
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
      let target: string;
      try {
        target = new URL(location, current).toString();
      } catch {
        throw new RedirectError(
          `${current} redirects to "${location}", which is not an address`,
        );
      }
      const problem = redirectProblem(url, target);
      if (problem !== null) {
        throw new RedirectError(
          `${current} redirects to ${target}, which is not followed: ${problem}`,
        );
      }
      current = target;
      continue;
    }
    if (!response.ok) {
      const body = Buffer.from(await response.arrayBuffer());
      if (response.status === 403) {
        const text = body.subarray(0, 400).toString("utf8");
        if (BLOCK_PATTERN.test(text)) {
          throw new BlockedHostError(new URL(current).host, url, text);
        }
      }
      throw new HttpError(response.status, current);
    }
    return { response, finalUrl: current };
  }
  throw new RedirectError(`too many redirects for ${url}`);
}

async function once(
  url: string,
  timeoutMs: number,
  pauseMs: number,
): Promise<Fetched> {
  const { response, finalUrl } = await open(url, timeoutMs, pauseMs);
  return {
    url,
    finalUrl,
    contentType: response.headers.get("content-type") ?? "",
    body: Buffer.from(await response.arrayBuffer()),
  };
}

export interface RequestOptions {
  timeoutMs?: number;
  log?: (line: string) => void;
  /** Pause between requests; the default is `PAUSE_MS`. */
  pauseMs?: number;
  /** Waits before each new try; the default is 3, 10 and 30 seconds. */
  retryWaitsMs?: readonly number[];
}

async function withRetries<T>(
  url: string,
  options: RequestOptions,
  attemptOnce: (timeoutMs: number, pauseMs: number) => Promise<T>,
  size: (result: T) => number,
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 300_000;
  const waits = options.retryWaitsMs ?? RETRY_WAITS_MS;
  for (let attempt = 0; ; attempt++) {
    try {
      const started = Date.now();
      const result = await attemptOnce(timeoutMs, options.pauseMs ?? PAUSE_MS);
      options.log?.(
        `  got ${url} (${size(result)} bytes, ${((Date.now() - started) / 1000).toFixed(1)} s)`,
      );
      return result;
    } catch (error) {
      const retryable =
        !(error instanceof BlockedHostError) &&
        !(error instanceof RedirectError) &&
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

/**
 * Fetches an address. Retries network errors and answers 429 and 5xx; does
 * not retry other answers (404 means "not there") or a firewall block.
 */
export async function politeGet(
  url: string,
  options: RequestOptions = {},
): Promise<Fetched> {
  return withRetries(
    url,
    options,
    (timeoutMs, pauseMs) => once(url, timeoutMs, pauseMs),
    (result) => result.body.length,
  );
}

export interface Downloaded {
  /** The address asked for. */
  url: string;
  /** The address that answered, after redirects. */
  finalUrl: string;
  contentType: string;
  /** The file the answer was written to. */
  path: string;
  bytes: number;
}

/**
 * Fetches an address into a file, writing it as it arrives. The same rules
 * as `politeGet`: one request at a time, pauses, retries with back-off, a
 * firewall block is reported and not tried again. The file appears under
 * `path` only when the whole answer has arrived; if the server states a
 * length and fewer bytes come, that is an error (and is tried again).
 */
export async function politeDownload(
  url: string,
  path: string,
  options: RequestOptions = {},
): Promise<Downloaded> {
  const part = `${path}.part`;
  return withRetries(
    url,
    { ...options, timeoutMs: options.timeoutMs ?? 1_800_000 },
    async (timeoutMs, pauseMs) => {
      const { response, finalUrl } = await open(url, timeoutMs, pauseMs);
      try {
        if (response.body === null) {
          throw new IncompleteDownloadError(`no content from ${finalUrl}`);
        }
        let bytes = 0;
        // fetch() gives the stream of the web; Node's own type for it is the
        // one `fromWeb` takes.
        const body = response.body as unknown as NodeReadableStream<Uint8Array>;
        const counted = Readable.fromWeb(body).on("data", (chunk: Buffer) => {
          bytes += chunk.length;
        });
        await pipeline(counted, createWriteStream(part));
        // The length is only known for an answer that is sent as it is stored.
        const stated = response.headers.get("content-length");
        if (
          stated !== null &&
          response.headers.get("content-encoding") === null &&
          Number(stated) !== bytes
        ) {
          throw new IncompleteDownloadError(
            `${finalUrl} sent ${bytes} bytes of the ${stated} it announced`,
          );
        }
        renameSync(part, path);
        return {
          url,
          finalUrl,
          contentType: response.headers.get("content-type") ?? "",
          path,
          bytes,
        };
      } catch (error) {
        rmSync(part, { force: true });
        throw error;
      }
    },
    (result) => result.bytes,
  );
}
