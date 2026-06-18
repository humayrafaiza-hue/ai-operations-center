import type OpenAI from "openai";

export const AGENT_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "analyzeWebsite",
      description:
        "Fetch and analyze a website URL. Returns SEO score, CTA suggestions, missing sections, and content improvements. Can save results as a GHL note on a contact.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Website URL to analyze" },
          contactId: {
            type: "string",
            description: "Optional GHL contact ID to save the report as a note",
          },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generateContent",
      description:
        "Read a website and generate social media posts (Facebook, LinkedIn, Twitter). Can save posts as GHL notes.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Website URL to base content on" },
          count: {
            type: "number",
            description: "Number of post variations to generate (default 3)",
          },
          contactId: {
            type: "string",
            description: "Optional contact ID to attach generated content as notes",
          },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "findColdLeads",
      description:
        "Search GHL contacts and find cold/stale leads with no recent activity. Filters by days since last update.",
      parameters: {
        type: "object",
        properties: {
          daysInactive: {
            type: "number",
            description: "Days without contact update (default 30)",
          },
          limit: {
            type: "number",
            description: "Max contacts to scan (default 100)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "createTasks",
      description:
        "Create follow-up tasks in GHL for a list of contact IDs. Used after identifying cold leads or stalled deals.",
      parameters: {
        type: "object",
        properties: {
          contactIds: {
            type: "array",
            items: { type: "string" },
            description: "GHL contact IDs",
          },
          title: { type: "string", description: "Task title" },
          body: { type: "string", description: "Task description" },
          dueInDays: {
            type: "number",
            description: "Days from now for due date (default 1)",
          },
        },
        required: ["contactIds", "title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "sendFollowupSMS",
      description:
        "Send follow-up SMS messages to contacts via GHL conversations.",
      parameters: {
        type: "object",
        properties: {
          contactIds: {
            type: "array",
            items: { type: "string" },
            description: "GHL contact IDs with phone numbers",
          },
          message: { type: "string", description: "SMS message body" },
          dryRun: {
            type: "boolean",
            description: "If true, preview without sending (default false)",
          },
        },
        required: ["contactIds", "message"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getStalledDeals",
      description:
        "Find opportunities/deals that need attention — stalled with no recent stage change.",
      parameters: {
        type: "object",
        properties: {
          daysStalled: {
            type: "number",
            description: "Days since last update (default 14)",
          },
          status: {
            type: "string",
            enum: ["open", "won", "lost", "all"],
            description: "Opportunity status filter",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "saveNote",
      description: "Save a note on a GHL contact.",
      parameters: {
        type: "object",
        properties: {
          contactId: { type: "string" },
          body: { type: "string" },
        },
        required: ["contactId", "body"],
      },
    },
  },
];
