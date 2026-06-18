"use client";

import { useState } from "react";

export interface ToolAction {
  tool: string;
  input: Record<string, unknown>;
  output: unknown;
  success: boolean;
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  actions?: ToolAction[];
}

const QUICK_PROMPTS = [
  "Analyze my website and create a Facebook post",
  "Find stale leads and send follow-up messages",
  "Create a blog post from my homepage",
  "Show deals that need attention",
  "Find cold leads and re-engage them",
];

const TOOL_LABELS: Record<string, string> = {
  analyzeWebsite: "Website Analysis",
  generateContent: "Content Generation",
  findColdLeads: "Find Cold Leads",
  createTasks: "Create Tasks",
  sendFollowupSMS: "Send Follow-up SMS",
  getStalledDeals: "Pipeline Assistant",
  saveNote: "Save GHL Note",
};

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Welcome to the AI Operations Center. Tell me what you want accomplished in GHL — I'll execute the actions for you.\n\nTry: \"Analyze my website\", \"Find cold leads\", or \"Show deals that need attention\".",
    },
  ]);
  const [input, setInput] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const userMessage: Message = { role: "user", content: text };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages
            .filter((m) => m.role === "user" || m.role === "assistant")
            .map(({ role, content }) => ({ role, content })),
          websiteUrl: websiteUrl || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Request failed");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.message,
          actions: data.actions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Error: ${err instanceof Error ? err.message : "Something went wrong"}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-b border-slate-800 bg-slate-950/80 px-6 py-5 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              GoHighLevel · MCP Agent
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">
              AI Operations Center
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Type an instruction. The agent executes GHL actions automatically.
            </p>
          </div>
          <div className="w-full sm:max-w-xs">
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Default Website URL
            </label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://yourclient.com"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 min-h-0 gap-6 px-6 py-6">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-4 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setInput(prompt)}
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-600 hover:text-emerald-300"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-900 text-slate-200"
                  }`}
                >
                  {msg.content}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-slate-700 pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">
                        Actions Executed
                      </p>
                      {msg.actions.map((action, j) => (
                        <ActionCard key={j} action={action} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-slate-900 px-4 py-3 text-sm text-slate-400">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    Executing GHL operations...
                  </span>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Analyze my website and create a Facebook post..."
              disabled={loading}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Execute
            </button>
          </form>
        </div>

        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-6 space-y-4">
            <FeatureCard
              title="Website Analysis"
              description="SEO score, CTA suggestions, content improvements — saved to GHL notes."
            />
            <FeatureCard
              title="Content Generator"
              description="Facebook, LinkedIn, Twitter posts from your homepage."
            />
            <FeatureCard
              title="Lead Re-engagement"
              description="Find cold leads, create tasks, send follow-up SMS."
            />
            <FeatureCard
              title="Pipeline Assistant"
              description="Surface stalled deals and create follow-up tasks."
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function FeatureCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{description}</p>
    </div>
  );
}

function ActionCard({ action }: { action: ToolAction }) {
  const label = TOOL_LABELS[action.tool] ?? action.tool;
  const output = action.output as Record<string, unknown>;

  return (
    <div
      className={`rounded-lg border p-3 text-xs ${
        action.success
          ? "border-emerald-800/50 bg-emerald-950/30"
          : "border-red-800/50 bg-red-950/30"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-white">{label}</span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
            action.success
              ? "bg-emerald-900 text-emerald-300"
              : "bg-red-900 text-red-300"
          }`}
        >
          {action.success ? "Success" : "Failed"}
        </span>
      </div>
      <ActionSummary tool={action.tool} output={output} />
    </div>
  );
}

function ActionSummary({
  tool,
  output,
}: {
  tool: string;
  output: Record<string, unknown>;
}) {
  if (output.error) {
    return <p className="mt-1 text-red-300">{String(output.error)}</p>;
  }

  switch (tool) {
    case "findColdLeads":
      return (
        <p className="mt-1 text-slate-300">
          {String(output.coldLeadCount ?? 0)} cold leads found (scanned{" "}
          {String(output.totalScanned ?? 0)})
        </p>
      );
    case "getStalledDeals":
      return (
        <p className="mt-1 text-slate-300">
          {String(output.stalledCount ?? 0)} deals need attention
        </p>
      );
    case "createTasks":
      return (
        <p className="mt-1 text-slate-300">
          {String(output.tasksCreated ?? 0)} tasks created
        </p>
      );
    case "sendFollowupSMS":
      return (
        <p className="mt-1 text-slate-300">
          {output.dryRun
            ? `Preview: would send to ${String((output.results as unknown[])?.length ?? 0)} contacts`
            : `${String(output.sent ?? 0)} SMS sent`}
        </p>
      );
    case "analyzeWebsite":
      return (
        <p className="mt-1 text-slate-300">
          SEO Score: {String(output.seoScore ?? "—")}
          {output.savedToGhl ? " · Saved to GHL" : ""}
        </p>
      );
    case "generateContent":
      return (
        <p className="mt-1 text-slate-300">
          Content generated
          {output.savedToGhl ? " · Saved to GHL" : ""}
        </p>
      );
    default:
      return null;
  }
}
