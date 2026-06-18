const GHL_MCP_URL = "https://services.leadconnectorhq.com/mcp/";

export interface McpToolResult {
  success: boolean;
  status?: number;
  data?: unknown;
  error?: string;
}

function getConfig() {
  const token = process.env.GHL_PIT_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;

  if (!token || !locationId) {
    throw new Error(
      "GHL_PIT_TOKEN and GHL_LOCATION_ID must be set in environment variables",
    );
  }

  return { token, locationId };
}

export async function callGhlMcpTool(
  name: string,
  args: Record<string, unknown> = {},
): Promise<McpToolResult> {
  const { token, locationId } = getConfig();

  const response = await fetch(GHL_MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${token}`,
      locationId,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });

  const text = await response.text();
  const dataLine = text
    .split("\n")
    .find((line) => line.startsWith("data: "));

  if (!dataLine) {
    return { success: false, error: "No response from GHL MCP server" };
  }

  const parsed = JSON.parse(dataLine.replace("data: ", "")) as {
    result?: { content?: Array<{ text?: string }>; isError?: boolean };
    error?: { message?: string };
  };

  if (parsed.error) {
    return { success: false, error: parsed.error.message ?? "MCP error" };
  }

  const contentText = parsed.result?.content?.[0]?.text;
  if (!contentText) {
    return { success: false, error: "Empty MCP response" };
  }

  const payload = JSON.parse(contentText) as McpToolResult;
  return payload;
}

export async function callGhlRest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { token } = getConfig();

  const response = await fetch(`https://services.leadconnectorhq.com${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Version: "2021-07-28",
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      (data as { message?: string }).message ?? `GHL API error ${response.status}`,
    );
  }

  return data as T;
}
