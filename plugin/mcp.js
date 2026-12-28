// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
export const ENDPOINT = "https://mcp.desearch.ai/mcp";
const PROTOCOL = "2025-03-26";

export class SearchError extends Error {
  constructor(code) {
    const messages = {
      key: "Add your Desearch API key in plugin settings.",
      query: "Enter a search query (up to 1,000 characters).",
      auth: "Desearch rejected the API key. Check plugin settings.",
      limit:
        "Desearch is unavailable for this key. Check balance or try again later.",
      network: "Could not reach Desearch. Check your connection and try again.",
      response: "Desearch returned an unexpected response. Please try again.",
    };
    super(messages[code] || messages.response);
    this.name = "SearchError";
    this.code = code;
  }
}

// Never expose transport exceptions, remote error bodies, headers or credentials.
export function publicError(error) {
  return error instanceof SearchError
    ? error.message
    : new SearchError("response").message;
}

export function decodeRpc(text, contentType, id) {
  let messages;
  try {
    messages = contentType.includes("text/event-stream")
      ? text.split(/\r?\n\r?\n/).flatMap((event) => {
          const data = event
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          return data ? [JSON.parse(data)] : [];
        })
      : [JSON.parse(text)];
  } catch {
    throw new SearchError("response");
  }
  const response = messages.find(
    (value) => value?.id === id && value.jsonrpc === "2.0",
  );
  if (!response || response.error || !response.result)
    throw new SearchError("response");
  return response.result;
}

export function normalizeResults(result) {
  if (result?.isError) {
    // Classify the remote failure, but never propagate its text.
    const text =
      result.content
        ?.filter((item) => item.type === "text")
        .map((item) => item.text)
        .join("\n") || "";
    if (/unauthori[sz]ed|invalid.api.key|authentication|\b40[13]\b/i.test(text))
      throw new SearchError("auth");
    if (/\b40[29]\b|insufficient|balance|rate.limit/i.test(text))
      throw new SearchError("limit");
    throw new SearchError("response");
  }
  let payload = result?.structuredContent;
  if (!payload) {
    // The first text block holds the JSON. Later blocks are separate notices.
    const text = result?.content?.find((item) => item.type === "text")?.text;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new SearchError("response");
    }
  }
  const rows = Array.isArray(payload)
    ? payload
    : (payload?.results ?? payload?.data);
  if (!Array.isArray(rows)) throw new SearchError("response");
  return rows.slice(0, 10).flatMap((row) => {
    try {
      const url = new URL(row.link || row.url);
      if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password
      )
        return [];
      const title = String(row.title || "")
        .trim()
        .slice(0, 300);
      const snippet =
        row.snippet ||
        (Array.isArray(row.highlights)
          ? row.highlights.filter((text) => typeof text === "string").join(" ")
          : "");
      return title
        ? [
            {
              title,
              url: url.href,
              snippet: String(snippet).slice(0, 1000),
            },
          ]
        : [];
    } catch {
      return [];
    }
  });
}

export async function searchWeb({ key, query, fetchImpl = globalThis.fetch }) {
  if (typeof key !== "string" || !key.trim()) throw new SearchError("key");
  if (typeof query !== "string" || !query.trim() || query.trim().length > 1000)
    throw new SearchError("query");
  let session;
  let protocol = PROTOCOL;
  const request = async (method, params, id) => {
    let response;
    try {
      response = await fetchImpl(ENDPOINT, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${key.trim()}`,
          "MCP-Protocol-Version": protocol,
          ...(session ? { "Mcp-Session-Id": session } : {}),
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          ...(id ? { id } : {}),
          method,
          params,
        }),
        signal: AbortSignal.timeout(45000),
      });
    } catch {
      throw new SearchError("network");
    }
    if ([401, 403].includes(response.status)) throw new SearchError("auth");
    if ([402, 429].includes(response.status)) throw new SearchError("limit");
    if (!response.ok) throw new SearchError("response");
    session = response.headers.get("mcp-session-id") || session;
    if (!id) return;
    let text;
    try {
      text = await response.text();
    } catch {
      throw new SearchError("network");
    }
    return decodeRpc(text, response.headers.get("content-type") || "", id);
  };
  const init = await request(
    "initialize",
    {
      protocolVersion: PROTOCOL,
      capabilities: {},
      clientInfo: { name: "desearch-logseq-plugin", version: "0.1.0" },
    },
    1,
  );
  if (
    !["2024-11-05", "2025-03-26", "2025-06-18"].includes(init.protocolVersion)
  )
    throw new SearchError("response");
  protocol = init.protocolVersion;
  await request("notifications/initialized", {});
  const result = await request(
    "tools/call",
    { name: "search-api", arguments: { query: query.trim() } },
    2,
  );
  return normalizeResults(result);
}

export function resultMarkdown(result) {
  const title = result.title.replace(/[\r\n\[\]\\]/g, " ");
  const url = result.url.replace(
    /[()\s<>]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `[${title}](${url})`;
}
