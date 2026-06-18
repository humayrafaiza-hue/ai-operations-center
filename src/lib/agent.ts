import OpenAI from "openai";
import { AGENT_TOOLS } from "./tools/definitions";
import { executeTool, type ToolAction } from "./tools/executor";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AgentResponse {
  message: string;
  actions: ToolAction[];
}

const SYSTEM_PROMPT = `You are the AI Operations Agent inside GoHighLevel (GHL).

Your job is to EXECUTE actions, not just answer questions. When a user asks you to do something, use the available tools to perform real GHL operations.

Capabilities:
- Analyze websites for SEO and conversion improvements
- Generate social media content from websites
- Find cold/stale leads in the CRM
- Create follow-up tasks for sales team
- Send follow-up SMS messages
- Identify stalled pipeline deals

Behavior:
1. When the user gives an instruction, break it into steps and call the appropriate tools.
2. For multi-step workflows (e.g. "find cold leads and re-engage"), execute tools in sequence:
   - First findColdLeads
   - Then ask or proceed with createTasks and/or sendFollowupSMS if user wants execution
3. When user says "yes" to creating tasks or sending SMS after a search, use the contact IDs from the previous results.
4. Summarize results clearly with counts and key details.
5. For website tasks, if no URL is given, ask for one.
6. Be concise but impressive — show that real actions were taken in GHL.

Demo mode: If user hasn't confirmed SMS sending, use dryRun: true for sendFollowupSMS unless they explicitly say to send.`;

export async function runAgent(
  messages: ChatMessage[],
  websiteUrl?: string,
): Promise<AgentResponse> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const openai = new OpenAI({ apiKey });
  const actions: ToolAction[] = [];

  const contextNote = websiteUrl
    ? `\n\nDefault website URL for this session: ${websiteUrl}`
    : "";

  const conversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT + contextNote },
    ...messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  let iterations = 0;
  const maxIterations = 8;

  while (iterations < maxIterations) {
    iterations++;

    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      messages: conversation,
      tools: AGENT_TOOLS,
      tool_choice: "auto",
    });

    const choice = completion.choices[0]?.message;
    if (!choice) break;

    if (choice.tool_calls?.length) {
      conversation.push(choice);

      for (const toolCall of choice.tool_calls) {
        if (toolCall.type !== "function") continue;

        const args = JSON.parse(toolCall.function.arguments) as Record<
          string,
          unknown
        >;
        const result = await executeTool(toolCall.function.name, args);
        actions.push(result);

        conversation.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(result.output),
        });
      }

      continue;
    }

    return {
      message: choice.content ?? "Done.",
      actions,
    };
  }

  return {
    message: "Completed the requested operations.",
    actions,
  };
}
