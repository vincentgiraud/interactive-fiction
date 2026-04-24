# Interactive Fiction Engine

An AI-powered interactive fiction engine that combines structured world state management with LLM-driven narrative generation. Type naturally, and the AI narrates your adventure — while a rule engine ensures the world stays consistent.

## Architecture

```
src/
├── index.ts                  # Entry point, game loop, .env loading
├── engine/
│   ├── game-engine.ts        # Orchestrator: LLM ↔ world state
│   └── world-state.ts        # State manager, action validation, win conditions
├── llm/
│   ├── client.ts             # Azure OpenAI client (Entra ID auth, Zod validation)
│   └── prompts.ts            # System prompt builder from scenario data
├── scenario/
│   └── types.ts              # Scenario definition TypeScript interfaces
└── ui/
    └── terminal.ts           # CLI interface (readline)

scenarios/
└── haunted-manor.json        # Demo scenario: gothic horror adventure
```

### Design Principles

- **The LLM proposes, the engine disposes.** The model returns structured JSON actions (move, take, talk, attack…) validated by Zod. The engine applies them only if they pass rule checks — the LLM never mutates world state directly.
- **Scenarios are data, not code.** Adventures are authored as JSON files defining locations, items, NPCs, rules, and win conditions. The engine is generic.
- **Sliding context window.** Only the last 5 turns of history are sent to the LLM, keeping token usage bounded.

## Prerequisites

- Node.js 18+
- An Azure AI Foundry project with an OpenAI deployment
- Azure CLI (`az login`) — authentication uses Microsoft Entra ID

Your account needs the **Cognitive Services User** role on the Azure AI resource.

## Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` with your endpoint and deployment name:

```
AZURE_OPENAI_ENDPOINT=https://my-ms-foundry-resource-name.services.ai.azure.com/api/projects/<my-ms-foundry-project-name>/openai/v1/
AZURE_OPENAI_DEPLOYMENT=<model-deployment-name>
```

Authenticate:

```bash
az login
```

## Run

```bash
npm run dev
```

Or specify a scenario:

```bash
npm run dev -- my-scenario
```

## Playing

Type natural language commands. The AI understands intent — no parser syntax required.

```
> look around
> go east
> pick up the silver letter opener
> talk to the servant
> use the mirror on the ghost
> check my inventory
> attack the shadow
```

Special commands: `help`, `quit`.

## Demo Scenario: The Haunted Manor

A gothic horror adventure in a decrepit Victorian manor. You're trapped inside — find the cursed amulet in the crypt and return to the entrance to escape. Beware of Lady Ashworth's ghost and the Shadow Guardian.

## Creating Scenarios

Scenarios are JSON files in `scenarios/`. A scenario defines:

| Field | Description |
|---|---|
| `locations` | Map of location IDs → name, description, exits, items, NPCs |
| `items` | Map of item IDs → properties, use effects, combinability |
| `npcs` | Map of NPC IDs → personality, dialogue seeds, hostility |
| `player` | Starting location, inventory, health |
| `winConditions` | Array of conditions that must all be met to win |
| `globalRules` | Natural language rules injected into the LLM system prompt |
| `setting`, `tone`, `themes` | Narrative directives for the LLM |

See `scenarios/haunted-manor.json` for a complete example.

## Tech Stack

- **TypeScript** — strict mode
- **OpenAI SDK** — chat completions via Azure AI Foundry endpoint
- **@azure/identity** — Entra ID keyless authentication (`DefaultAzureCredential`)
- **Zod** — runtime validation of LLM JSON responses
- **dotenv** — environment configuration
