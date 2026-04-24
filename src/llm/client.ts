import { OpenAI } from "openai";
import { DefaultAzureCredential } from "@azure/identity";
import { z } from "zod";

const SCOPE = "https://ai.azure.com/.default";

const ActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("move"), direction: z.string(), targetLocation: z.string() }),
  z.object({ type: z.literal("take"), itemId: z.string() }),
  z.object({ type: z.literal("drop"), itemId: z.string() }),
  z.object({ type: z.literal("use"), itemId: z.string(), targetId: z.string().optional() }),
  z.object({ type: z.literal("talk"), npcId: z.string() }),
  z.object({ type: z.literal("attack"), npcId: z.string() }),
  z.object({ type: z.literal("look") }),
  z.object({ type: z.literal("inventory") }),
  z.object({ type: z.literal("set_flag"), flag: z.string(), value: z.boolean() }),
  z.object({ type: z.literal("reveal_item"), itemId: z.string() }),
  z.object({ type: z.literal("unlock"), locationId: z.string() }),
  z.object({ type: z.literal("damage_player"), amount: z.number() }),
  z.object({ type: z.literal("heal_player"), amount: z.number() }),
  z.object({ type: z.literal("npc_dies"), npcId: z.string() }),
  z.object({ type: z.literal("none") }),
]);

const LLMResponseSchema = z.object({
  narrative: z.string(),
  actions: z.array(ActionSchema),
  internalThought: z.string().optional(),
});

export type LLMResponse = z.infer<typeof LLMResponseSchema>;

export class LLMClient {
  private credential: DefaultAzureCredential;
  private baseURL: string;
  private deployment: string;

  constructor(config: {
    endpoint: string;
    deployment: string;
  }) {
    this.deployment = config.deployment;
    this.baseURL = config.endpoint;
    this.credential = new DefaultAzureCredential();
  }

  private async getClient(): Promise<OpenAI> {
    const token = await this.credential.getToken(SCOPE);
    return new OpenAI({
      baseURL: this.baseURL,
      apiKey: token.token,
    });
  }

  async generateResponse(
    systemPrompt: string,
    worldContext: string,
    playerInput: string,
    recentHistory: string,
  ): Promise<LLMResponse> {
    const userMessage = [
      "=== WORLD STATE ===",
      worldContext,
      "",
      "=== RECENT HISTORY ===",
      recentHistory || "(Game just started)",
      "",
      "=== PLAYER INPUT ===",
      playerInput,
    ].join("\n");

    const client = await this.getClient();
    const response = await client.chat.completions.create({
      model: this.deployment,
      temperature: 0.8,
      max_completion_tokens: 1024,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return { narrative: "A strange silence fills the air. Nothing happens.", actions: [{ type: "none" }] };
    }

    try {
      const parsed = JSON.parse(content);
      return LLMResponseSchema.parse(parsed);
    } catch {
      return {
        narrative: content.slice(0, 500),
        actions: [{ type: "none" }],
      };
    }
  }
}
