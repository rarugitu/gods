import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { after, before, test } from "node:test";

import { BlockedHostError, HttpError, USER_AGENT, politeGet } from "../../tools/lib/http.ts";

// A server on this machine stands in for the scan libraries: the tests need
// no network.
let server: Server;
let base = "";
const seen: { url: string; agent: string }[] = [];
let failures = 0;

before(async () => {
  server = createServer((request, response) => {
    const url = request.url ?? "";
    seen.push({ url, agent: request.headers["user-agent"] ?? "" });
    if (url === "/ok") {
      response.writeHead(200, { "content-type": "text/plain" }).end("fine");
    } else if (url === "/moved") {
      response.writeHead(302, { location: "/blocked" }).end();
    } else if (url === "/blocked") {
      // What the sandbox proxy answers for a host that is not allowed.
      response
        .writeHead(403, { "content-type": "text/plain" })
        .end("Approval required for dn790003.ca.archive.org:443.\n\nReview and respond with:\n");
    } else if (url === "/forbidden") {
      response.writeHead(403).end("no");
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
    assert.match(error.message, /the sandbox firewall blocks .*needed for .*\/moved.*Approval required/);
    return true;
  });
  // A block is not tried again.
  assert.equal(seen.filter((s) => s.url === "/blocked").length, 1);
});

test("other refusals are plain errors and are not tried again", async () => {
  await assert.rejects(politeGet(`${base}/forbidden`, quick), (error: unknown) => {
    assert.ok(error instanceof HttpError && !(error instanceof BlockedHostError));
    assert.equal(error.status, 403);
    return true;
  });
  await assert.rejects(politeGet(`${base}/missing`, quick), /HTTP 404/);
  assert.equal(seen.filter((s) => s.url === "/missing").length, 1);
});

test("a busy server is tried again, with a limit", async () => {
  const lines: string[] = [];
  const result = await politeGet(`${base}/flaky`, { ...quick, log: (l) => lines.push(l) });
  assert.equal(result.body.toString("utf8"), "at last");
  assert.equal(seen.filter((s) => s.url === "/flaky").length, 3);
  assert.equal(lines.filter((l) => l.includes("trying again")).length, 2);
  failures = -10;
  await assert.rejects(politeGet(`${base}/flaky`, { ...quick, retryWaitsMs: [1] }), /HTTP 503/);
});

test("requests are spaced out", async () => {
  const started = Date.now();
  await politeGet(`${base}/ok`, { pauseMs: 150 });
  await politeGet(`${base}/ok`, { pauseMs: 150 });
  assert.ok(Date.now() - started >= 150, "the second request waits for the pause");
});
