import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { searchWeb, publicError } from "../plugin/mcp.js";

const key = process.env.DESEARCH_QA_API_KEY;
if (!key)
  throw new Error(
    "Run with a QA key supplied in the environment; never pass it as an argument.",
  );
const canary = "invalid-" + randomUUID();
const query = "Logseq official documentation plugins";
const rawToolResponses = [];
const fetchImpl = async (url, options) => {
  const response = await fetch(url, options);
  if (JSON.parse(options.body).method === "tools/call") {
    rawToolResponses.push({
      status: response.status,
      contentType: response.headers.get("content-type"),
      body: await response.clone().text(),
    });
  }
  return response;
};
const results = await searchWeb({ key, query, fetchImpl });
if (
  !results.length ||
  results.some((r) => !r.title || !r.url.startsWith("http"))
)
  throw new Error("Expected titled live results.");
let failure;
try {
  await searchWeb({ key: canary, query });
} catch (error) {
  failure = { code: error.code, message: publicError(error) };
}
if (failure?.code !== "auth")
  throw new Error("Expected invalid-key authentication rejection.");
const record =
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      endpoint: "https://mcp.desearch.ai/mcp",
      query,
      resultCount: results.length,
      results,
      rawToolResponses,
      invalidKey: failure,
      canaryNoEcho: true,
    },
    null,
    2,
  ) + "\n";
if ([key, canary].some((secret) => record.includes(secret)))
  throw new Error("Secret scan failed; no output was saved.");
await mkdir("verification", { recursive: true });
await writeFile("verification/live-smoke.json", record);
console.log(
  `Live MCP search: ${results.length} titled results; invalid key rejected; output secret scan passed.`,
);
