import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { after, before, test } from "node:test";

import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  BlockedHostError,
  HttpError,
  RedirectError,
  USER_AGENT,
  politeDownload,
  politeGet,
  redirectProblem,
} from "../../tools/lib/http.ts";

// A server on this machine stands in for the scan libraries: the tests need
// no network.
let server: Server;
let base = "";
const seen: { url: string; agent: string }[] = [];
let failures = 0;
let cuts = 0;
// 3 MB that differ from byte to byte, so a lost or doubled piece shows.
const BIG = Buffer.alloc(3 * 1024 * 1024);
for (let i = 0; i < BIG.length; i++) BIG[i] = (i * 31 + (i >> 8)) & 0xff;

before(async () => {
  server = createServer((request, response) => {
    const url = request.url ?? "";
    seen.push({ url, agent: request.headers["user-agent"] ?? "" });
    if (url === "/ok") {
      response.writeHead(200, { "content-type": "text/plain" }).end("fine");
    } else if (url === "/moved") {
      response.writeHead(302, { location: "/blocked" }).end();
    } else if (url === "/elsewhere") {
      // The same server under another host name: for the tool, another host.
      const port = (server.address() as { port: number }).port;
      response
        .writeHead(302, { location: `http://localhost:${port}/ok` })
        .end();
    } else if (url === "/loop") {
      response.writeHead(302, { location: "/loop" }).end();
    } else if (url === "/blocked") {
      // What the sandbox proxy answers for a host that is not allowed.
      response
        .writeHead(403, { "content-type": "text/plain" })
        .end(
          "Approval required for dn790003.ca.archive.org:443.\n\nReview and respond with:\n",
        );
    } else if (url === "/forbidden") {
      response.writeHead(403).end("no");
    } else if (url === "/big") {
      response.writeHead(200, {
        "content-type": "text/xml",
        "content-length": BIG.length,
      });
      response.end(BIG);
    } else if (url === "/cut") {
      // Twice the connection drops after a third of the file.
      cuts++;
      response.writeHead(200, { "content-length": BIG.length });
      if (cuts < 3) {
        response.write(BIG.subarray(0, BIG.length / 3), () =>
          response.destroy(),
        );
      } else {
        response.end(BIG);
      }
    } else if (url === "/flaky") {
      failures++;
      if (failures < 3) response.writeHead(503).end("busy");
      else response.writeHead(200).end("at last");
    } else {
      response.writeHead(404).end("not here");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object");
  base = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const quick = { pauseMs: 0, retryWaitsMs: [1, 1, 1] };

test("a page is fetched with the generic user agent", async () => {
  const result = await politeGet(`${base}/ok`, quick);
  assert.equal(result.body.toString("utf8"), "fine");
  assert.equal(result.contentType, "text/plain");
  assert.equal(seen.at(-1)?.agent, USER_AGENT);
  assert.doesNotMatch(USER_AGENT, /@/, "no contact details in the user agent");
});

test("a firewall block is reported with the host, also after a redirect", async () => {
  await assert.rejects(politeGet(`${base}/moved`, quick), (error: unknown) => {
    assert.ok(error instanceof BlockedHostError);
    assert.equal(error.host, new URL(base).host);
    assert.match(
      error.message,
      /the sandbox firewall blocks .*needed for .*\/moved.*Approval required/,
    );
    return true;
  });
  // A block is not tried again.
  assert.equal(seen.filter((s) => s.url === "/blocked").length, 1);
});

test("a redirect to another host is not followed, and not tried again", async () => {
  const before = seen.length;
  await assert.rejects(
    politeGet(`${base}/elsewhere`, quick),
    (error: unknown) => {
      assert.ok(error instanceof RedirectError);
      assert.match(
        error.message,
        /\/elsewhere redirects to http:\/\/localhost:\d+\/ok, which is not followed: localhost is not 127\.0\.0\.1 or a host under it/,
      );
      return true;
    },
  );
  // One request: the address the redirect names was not asked for.
  assert.deepEqual(
    seen.slice(before).map((s) => s.url),
    ["/elsewhere"],
  );
  const folder = mkdtempSync(join(tmpdir(), "numina-http-test-"));
  try {
    await assert.rejects(
      politeDownload(`${base}/elsewhere`, join(folder, "none"), quick),
      RedirectError,
    );
    assert.deepEqual(readdirSync(folder), []);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("redirects without end are one failure, not tried again", async () => {
  const before = seen.length;
  await assert.rejects(politeGet(`${base}/loop`, quick), (error: unknown) => {
    assert.ok(error instanceof RedirectError);
    assert.match(error.message, /too many redirects/);
    return true;
  });
  assert.equal(seen.slice(before).length, 7);
});

test("which redirects are followed", () => {
  const asked = "https://archive.org/download/some-book/some-book_djvu.xml";
  // The Internet Archive answers from its own file hosts.
  assert.equal(
    redirectProblem(
      asked,
      "https://dn760002.eu.archive.org/0/items/some-book/x.xml",
    ),
    null,
  );
  assert.equal(redirectProblem(asked, "https://archive.org/other"), null);
  assert.equal(redirectProblem(asked, "https://ARCHIVE.org/other"), null);
  assert.match(
    redirectProblem(asked, "https://archive.org.example.net/x") ?? "",
    /is not archive\.org or a host under it/,
  );
  assert.match(
    redirectProblem(asked, "https://notarchive.org/x") ?? "",
    /is not archive\.org/,
  );
  assert.match(
    redirectProblem(asked, "https://example.net/x") ?? "",
    /is not archive\.org/,
  );
  assert.match(
    redirectProblem(asked, "http://archive.org/other") ?? "",
    /leaves https:\/\/ for http:\/\//,
  );
  assert.match(
    redirectProblem(asked, "file:///etc/passwd") ?? "",
    /leaves https:/,
  );
  // From http, a step up to https is followed.
  assert.equal(
    redirectProblem("http://archive.org/a", "https://archive.org/a"),
    null,
  );
});

test("other refusals are plain errors and are not tried again", async () => {
  await assert.rejects(
    politeGet(`${base}/forbidden`, quick),
    (error: unknown) => {
      assert.ok(
        error instanceof HttpError && !(error instanceof BlockedHostError),
      );
      assert.equal(error.status, 403);
      return true;
    },
  );
  await assert.rejects(politeGet(`${base}/missing`, quick), /HTTP 404/);
  assert.equal(seen.filter((s) => s.url === "/missing").length, 1);
});

test("a busy server is tried again, with a limit", async () => {
  const lines: string[] = [];
  const result = await politeGet(`${base}/flaky`, {
    ...quick,
    log: (l) => lines.push(l),
  });
  assert.equal(result.body.toString("utf8"), "at last");
  assert.equal(seen.filter((s) => s.url === "/flaky").length, 3);
  assert.equal(lines.filter((l) => l.includes("trying again")).length, 2);
  failures = -10;
  await assert.rejects(
    politeGet(`${base}/flaky`, { ...quick, retryWaitsMs: [1] }),
    /HTTP 503/,
  );
});

test("requests are spaced out", async () => {
  const started = Date.now();
  await politeGet(`${base}/ok`, { pauseMs: 150 });
  await politeGet(`${base}/ok`, { pauseMs: 150 });
  assert.ok(
    Date.now() - started >= 150,
    "the second request waits for the pause",
  );
});

test("a large file is written to disk as it arrives", async () => {
  const folder = mkdtempSync(join(tmpdir(), "numina-http-test-"));
  try {
    const path = join(folder, "big.xml");
    const result = await politeDownload(`${base}/big`, path, quick);
    assert.equal(result.bytes, BIG.length);
    assert.equal(result.contentType, "text/xml");
    assert.ok(readFileSync(path).equals(BIG));
    assert.equal(seen.at(-1)?.agent, USER_AGENT);
    // A download that breaks off is tried again, and leaves no part behind.
    const lines: string[] = [];
    const again = join(folder, "cut.bin");
    await politeDownload(`${base}/cut`, again, {
      ...quick,
      log: (l) => lines.push(l),
    });
    assert.ok(readFileSync(again).equals(BIG));
    assert.equal(lines.filter((l) => l.includes("trying again")).length, 2);
    assert.deepEqual(readdirSync(folder).sort(), ["big.xml", "cut.bin"]);
    // A refusal or a block writes no file.
    await assert.rejects(
      politeDownload(`${base}/missing`, join(folder, "none"), quick),
      /HTTP 404/,
    );
    await assert.rejects(
      politeDownload(`${base}/moved`, join(folder, "none"), quick),
      BlockedHostError,
    );
    assert.equal(existsSync(join(folder, "none")), false);
    assert.equal(existsSync(join(folder, "none.part")), false);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
