import test from "node:test";
import assert from "node:assert/strict";
import {
  searchWeb,
  decodeRpc,
  normalizeResults,
  publicError,
  resultMarkdown,
  ENDPOINT,
} from "../plugin/mcp.js";

const rpc = (id, result, headers = {}) =>
  new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), {
    headers: { "content-type": "application/json", ...headers },
  });
const found = {
  content: [
    {
      type: "text",
      text: JSON.stringify({
        results: [
          {
            title: "Logseq docs",
            url: "https://docs.logseq.com/",
            highlights: ["Plugin guide", "Documentation"],
          },
        ],
      }),
    },
    { type: "text", text: "Additional tool information" },
  ],
};

test("initializes, forwards session/version, notifies, then invokes only search-api", async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    assert.equal(url, ENDPOINT);
    assert.equal(opts.redirect, "error");
    const body = JSON.parse(opts.body);
    calls.push(body);
    assert.equal(opts.headers.Authorization, "Bearer test-only");
    if (body.method === "initialize")
      return rpc(
        1,
        { protocolVersion: "2025-03-26" },
        { "mcp-session-id": "test-session" },
      );
    assert.equal(opts.headers["Mcp-Session-Id"], "test-session");
    if (body.method === "notifications/initialized")
      return new Response(null, { status: 202 });
    return rpc(2, found);
  };
  assert.deepEqual(
    await searchWeb({ key: "test-only", query: "  Logseq ", fetchImpl }),
    [
      {
        title: "Logseq docs",
        url: "https://docs.logseq.com/",
        snippet: "Plugin guide Documentation",
      },
    ],
  );
  assert.deepEqual(
    calls.map((c) => c.method),
    ["initialize", "notifications/initialized", "tools/call"],
  );
  assert.deepEqual(calls[2].params, {
    name: "search-api",
    arguments: { query: "Logseq" },
  });
});

test("search-api supports empty results and rows without highlights", () => {
  assert.deepEqual(
    normalizeResults({ structuredContent: { results: [] } }),
    [],
  );
  const row = { title: "Logseq", url: "https://logseq.com/" };
  assert.deepEqual(
    normalizeResults({ structuredContent: { results: [row] } }),
    [{ ...row, snippet: "" }],
  );
});

test("SSE accepts CRLF, multiline data and intervening notifications, requires matching ID", () => {
  assert.deepEqual(
    decodeRpc(
      'event: message\r\ndata: {"jsonrpc":"2.0","method":"notifications/progress"}\r\n\r\ndata: {"jsonrpc":"2.0",\r\ndata: "id":2,"result":{"ok":true}}\r\n\r\n',
      "text/event-stream",
      2,
    ),
    { ok: true },
  );
  assert.throws(() =>
    decodeRpc('{"jsonrpc":"2.0","id":3,"result":{}}', "application/json", 2),
  );
});

test("canary stays out of authentication, remote tool, network and parse failure messages", async () => {
  const canary = "canary-" + crypto.randomUUID();
  const failures = [
    async () => new Response(canary, { status: 401 }),
    async () => {
      throw new Error(canary);
    },
    async () => new Response(canary),
    async (_url, opts) => {
      const { method } = JSON.parse(opts.body);
      if (method === "initialize")
        return rpc(1, { protocolVersion: "2025-03-26" });
      if (method === "notifications/initialized")
        return new Response(null, { status: 202 });
      return rpc(2, {
        isError: true,
        content: [{ type: "text", text: canary }],
      });
    },
  ];
  for (const fetchImpl of failures) {
    await assert.rejects(
      searchWeb({ key: canary, query: "Logseq", fetchImpl }),
      (error) => {
        assert.ok(!String(error).includes(canary));
        assert.ok(!publicError(error).includes(canary));
        assert.ok(!JSON.stringify(error).includes(canary));
        return true;
      },
    );
  }
  assert.ok(!publicError(new Error(canary)).includes(canary));
});

test("missing key/query does not make a network call", async () => {
  const fetchImpl = () => assert.fail("unexpected network call");
  await assert.rejects(searchWeb({ key: "", query: "Logseq", fetchImpl }));
  await assert.rejects(searchWeb({ key: "test-only", query: " ", fetchImpl }));
});

test("unsafe URLs, credentials and untitled entries cannot become citations", () => {
  const rows = [
    { title: "bad", link: "javascript:alert(1)" },
    { title: "bad", link: "https://secret@example.com" },
    { title: "", link: "https://example.com" },
    { title: "safe", link: "https://example.com/path" },
  ];
  assert.deepEqual(normalizeResults({ structuredContent: { data: rows } }), [
    { title: "safe", url: "https://example.com/path", snippet: "" },
  ]);
  assert.throws(() =>
    normalizeResults({ content: [{ type: "text", text: "invalid json" }] }),
  );
});

test("citations escape Markdown delimiters without introducing a new block", () => {
  assert.equal(
    resultMarkdown({ title: "A]\\[\nB", url: "https://example.com/a(b)" }),
    "[A    B](https://example.com/a%28b%29)",
  );
});
