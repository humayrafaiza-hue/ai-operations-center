import OpenAI from "openai";
import { callGhlMcpTool, callGhlRest } from "../ghl-mcp";
import { fetchWebsite } from "../website";

export interface ToolAction {
  tool: string;
  input: Record<string, unknown>;
  output: unknown;
  success: boolean;
}

export interface GhlContact {
  id: string;
  contactName?: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  dateUpdated?: string;
  tags?: string[];
}

export interface GhlOpportunity {
  id: string;
  name: string;
  status: string;
  contactId: string;
  updatedAt: string;
  lastStageChangeAt?: string;
  monetaryValue?: number;
  contact?: { name?: string; email?: string; phone?: string };
}

function getOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  return new OpenAI({ apiKey });
}

function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

async function getContacts(limit = 100): Promise<GhlContact[]> {
  const result = await callGhlMcpTool("contacts_get-contacts", {
    query_limit: Math.min(limit, 100),
  });

  if (!result.success) {
    throw new Error(result.error ?? "Failed to fetch contacts");
  }

  const data = result.data as {
    contacts?: GhlContact[];
  };

  return data.contacts ?? [];
}

async function getOpportunities(
  status = "open",
  limit = 50,
): Promise<GhlOpportunity[]> {
  const result = await callGhlMcpTool("opportunities_search-opportunity", {
    query_limit: Math.min(limit, 100),
    query_status: status,
  });

  if (!result.success) {
    throw new Error(result.error ?? "Failed to fetch opportunities");
  }

  const data = result.data as { opportunities?: GhlOpportunity[] };
  return data.opportunities ?? [];
}

async function analyzeWithAI(
  system: string,
  user: string,
): Promise<string> {
  const openai = getOpenAI();
  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.4,
  });

  return completion.choices[0]?.message?.content ?? "";
}

export async function analyzeWebsite(args: {
  url: string;
  contactId?: string;
}): Promise<Record<string, unknown>> {
  const snapshot = await fetchWebsite(args.url);

  const analysis = await analyzeWithAI(
    `You are an SEO and conversion expert. Analyze websites and return structured JSON only with keys: seoScore (0-100 number), ctaSuggestions (string[]), missingSections (string[]), contentImprovements (string[]), summary (string).`,
    `Analyze this website:\n\nURL: ${snapshot.url}\nTitle: ${snapshot.title}\nDescription: ${snapshot.description}\nHeadings: ${snapshot.headings.join(", ")}\nContent preview: ${snapshot.textPreview.slice(0, 2500)}`,
  );

  let report: Record<string, unknown>;
  try {
    const jsonMatch = analysis.match(/\{[\s\S]*\}/);
    report = jsonMatch
      ? (JSON.parse(jsonMatch[0]) as Record<string, unknown>)
      : { summary: analysis };
  } catch {
    report = { summary: analysis };
  }

  report.website = { url: snapshot.url, title: snapshot.title };

  if (args.contactId) {
    const noteBody = `AI Website Analysis\n\nURL: ${snapshot.url}\nSEO Score: ${report.seoScore ?? "N/A"}\n\n${JSON.stringify(report, null, 2)}`;
    await saveContactNote(args.contactId, noteBody);
    report.savedToGhl = { contactId: args.contactId, type: "note" };
  }

  return report;
}

export async function generateContent(args: {
  url: string;
  count?: number;
  contactId?: string;
}): Promise<Record<string, unknown>> {
  const snapshot = await fetchWebsite(args.url);
  const count = args.count ?? 3;

  const content = await analyzeWithAI(
    `You are a social media strategist. Return JSON only with keys: facebook (array of ${count} posts), linkedin (array of ${count} posts), twitter (array of ${count} posts). Each post should be engaging and based on the website content.`,
    `Website: ${snapshot.url}\nTitle: ${snapshot.title}\nDescription: ${snapshot.description}\nHeadings: ${snapshot.headings.join(", ")}\nContent: ${snapshot.textPreview.slice(0, 2000)}`,
  );

  let posts: Record<string, unknown>;
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    posts = jsonMatch
      ? (JSON.parse(jsonMatch[0]) as Record<string, unknown>)
      : { raw: content };
  } catch {
    posts = { raw: content };
  }

  posts.sourceUrl = snapshot.url;

  if (args.contactId) {
    const noteBody = `AI Generated Social Content\n\nSource: ${snapshot.url}\n\n${JSON.stringify(posts, null, 2)}`;
    await saveContactNote(args.contactId, noteBody);
    posts.savedToGhl = { contactId: args.contactId, type: "note" };
  }

  return posts;
}

export async function findColdLeads(args: {
  daysInactive?: number;
  limit?: number;
}): Promise<Record<string, unknown>> {
  const daysInactive = args.daysInactive ?? 30;
  const cutoff = daysAgo(daysInactive);
  const contacts = await getContacts(args.limit ?? 100);

  const coldLeads = contacts.filter((c) => {
    if (!c.dateUpdated) return false;
    return new Date(c.dateUpdated) < cutoff;
  });

  return {
    daysInactive,
    totalScanned: contacts.length,
    coldLeadCount: coldLeads.length,
    leads: coldLeads.map((c) => ({
      id: c.id,
      name:
        c.contactName ||
        [c.firstName, c.lastName].filter(Boolean).join(" ") ||
        c.email,
      email: c.email,
      phone: c.phone,
      lastUpdated: c.dateUpdated,
      tags: c.tags ?? [],
    })),
  };
}

export async function createTasks(args: {
  contactIds: string[];
  title: string;
  body?: string;
  dueInDays?: number;
}): Promise<Record<string, unknown>> {
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + (args.dueInDays ?? 1));
  const dueDateStr = dueDate.toISOString().split("T")[0];

  const results: Array<{ contactId: string; success: boolean; error?: string }> =
    [];

  for (const contactId of args.contactIds) {
    try {
      await callGhlRest(`/contacts/${contactId}/tasks`, {
        method: "POST",
        body: JSON.stringify({
          title: args.title,
          body: args.body ?? args.title,
          dueDate: dueDateStr,
          completed: false,
        }),
      });
      results.push({ contactId, success: true });
    } catch (err) {
      results.push({
        contactId,
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return {
    tasksCreated: results.filter((r) => r.success).length,
    tasksFailed: results.filter((r) => !r.success).length,
    results,
  };
}

export async function sendFollowupSMS(args: {
  contactIds: string[];
  message: string;
  dryRun?: boolean;
}): Promise<Record<string, unknown>> {
  const results: Array<{
    contactId: string;
    success: boolean;
    dryRun?: boolean;
    error?: string;
  }> = [];

  for (const contactId of args.contactIds) {
    if (args.dryRun) {
      results.push({ contactId, success: true, dryRun: true });
      continue;
    }

    const result = await callGhlMcpTool("conversations_send-a-new-message", {
      body_contactId: contactId,
      body_type: "SMS",
      body_message: args.message,
    });

    results.push({
      contactId,
      success: result.success,
      error: result.success ? undefined : (result.error ?? "Send failed"),
    });
  }

  return {
    message: args.message,
    sent: results.filter((r) => r.success && !r.dryRun).length,
    failed: results.filter((r) => !r.success).length,
    dryRun: !!args.dryRun,
    results,
  };
}

export async function getStalledDeals(args: {
  daysStalled?: number;
  status?: string;
}): Promise<Record<string, unknown>> {
  const daysStalled = args.daysStalled ?? 14;
  const cutoff = daysAgo(daysStalled);
  const opportunities = await getOpportunities(args.status ?? "open");

  const stalled = opportunities.filter((o) => {
    const lastChange = o.lastStageChangeAt ?? o.updatedAt;
    return lastChange && new Date(lastChange) < cutoff;
  });

  return {
    daysStalled,
    totalOpportunities: opportunities.length,
    stalledCount: stalled.length,
    deals: stalled.map((o) => ({
      id: o.id,
      name: o.name,
      status: o.status,
      contactId: o.contactId,
      contactName: o.contact?.name,
      monetaryValue: o.monetaryValue,
      lastUpdated: o.updatedAt,
      lastStageChange: o.lastStageChangeAt,
    })),
  };
}

export async function saveContactNote(
  contactId: string,
  body: string,
): Promise<void> {
  await callGhlRest(`/contacts/${contactId}/notes`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
): Promise<ToolAction> {
  try {
    let output: Record<string, unknown>;

    switch (name) {
      case "analyzeWebsite":
        output = await analyzeWebsite(args as { url: string; contactId?: string });
        break;
      case "generateContent":
        output = await generateContent(
          args as { url: string; count?: number; contactId?: string },
        );
        break;
      case "findColdLeads":
        output = await findColdLeads(
          args as { daysInactive?: number; limit?: number },
        );
        break;
      case "createTasks":
        output = await createTasks(
          args as {
            contactIds: string[];
            title: string;
            body?: string;
            dueInDays?: number;
          },
        );
        break;
      case "sendFollowupSMS":
        output = await sendFollowupSMS(
          args as {
            contactIds: string[];
            message: string;
            dryRun?: boolean;
          },
        );
        break;
      case "getStalledDeals":
        output = await getStalledDeals(
          args as { daysStalled?: number; status?: string },
        );
        break;
      case "saveNote":
        await saveContactNote(args.contactId as string, args.body as string);
        output = { saved: true, contactId: args.contactId };
        break;
      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return { tool: name, input: args, output, success: true };
  } catch (err) {
    return {
      tool: name,
      input: args,
      output: { error: err instanceof Error ? err.message : "Tool failed" },
      success: false,
    };
  }
}
