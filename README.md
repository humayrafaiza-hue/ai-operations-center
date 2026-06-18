# AI Operations Center

**Autonomous GHL operator demo** — users type a simple instruction, and the AI agent executes multiple GoHighLevel actions automatically via the official GHL MCP server.

Built for EOW mockup / client presentation.

## Features

| Feature | What it does |
|---------|--------------|
| **Website Analysis** | Fetches homepage, generates SEO score, CTA suggestions, content improvements |
| **Content Generator** | Creates Facebook, LinkedIn, Twitter posts from website content |
| **Lead Re-engagement** | Finds cold leads (30+ days inactive), creates tasks, sends follow-up SMS |
| **Pipeline Assistant** | Surfaces stalled deals and creates follow-up tasks |

## Architecture

```
User Chat UI (Next.js)
      ↓
OpenAI Agent (function calling)
      ↓
Tool Executor
      ↓
GHL MCP Server + REST API
      ↓
Contacts · Opportunities · Tasks · SMS · Notes
```

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env.local` and fill in:

```env
OPENAI_API_KEY=sk-your-key
GHL_PIT_TOKEN=pit-your-token
GHL_LOCATION_ID=your-location-id
```

Get GHL credentials from **Settings → Private Integrations** in your sub-account.

### 3. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Demo Prompts

Try these in the chat:

- `Analyze my website` (set default URL in the header field)
- `Create 5 social posts from my website`
- `Find cold leads and re-engage them`
- `Show deals that need attention`
- `Find leads that haven't replied in 30 days, create tasks for my sales team`

## GHL MCP Tools Used

- `contacts_get-contacts` — scan leads
- `opportunities_search-opportunity` — pipeline data
- `conversations_send-a-new-message` — SMS follow-ups
- GHL REST API — create tasks and notes on contacts

## Embedding in GHL

For the client demo, this page can be:

1. **Hosted externally** and linked from a GHL Custom Menu Item (iframe or new tab)
2. **Deployed to Vercel** with env vars configured
3. Positioned as: *"AI Operations Center — first version of an autonomous GHL operator"*

### Custom Menu setup in GHL

1. Settings → Custom Menu Links
2. Add menu item: **AI Operations Center**
3. URL: your deployed app URL (e.g. `https://your-app.vercel.app`)

## Tech Stack

- Next.js 16 (App Router)
- OpenAI API (function calling / agent loop)
- GHL Official MCP Server
- Tailwind CSS

## Presentation Talking Points

> Instead of navigating menus and workflows, users simply tell the agent what they want accomplished, and the agent executes the required GHL actions automatically.

**Chatbot** answers questions. **Agent** performs actions.

Example wow moment:

> *Find leads that haven't replied in 30 days, send a follow-up SMS, create a task for my sales team, and summarize the results.*

The agent will search contacts → create tasks → preview/send SMS → return a summary.

## License

Private — demo project for client presentation.
