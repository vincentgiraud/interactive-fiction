import type { ScenarioDefinition } from "../scenario/types.js";
import {
  type WorldState,
  type HistoryEntry,
  initWorldState,
  getVisibleContext,
  applyAction,
  checkWinConditions,
} from "./world-state.js";
import { LLMClient, type LLMResponse } from "../llm/client.js";
import { buildSystemPrompt, buildHistoryContext } from "../llm/prompts.js";

export class GameEngine {
  readonly scenario: ScenarioDefinition;
  state: WorldState;
  private llm: LLMClient;
  private systemPrompt: string;

  constructor(scenario: ScenarioDefinition, llmConfig: {
    endpoint: string;
    deployment: string;
  }) {
    this.scenario = scenario;
    this.state = initWorldState(scenario);
    this.llm = new LLMClient(llmConfig);
    this.systemPrompt = buildSystemPrompt(scenario);
  }

  getIntroText(): string {
    const loc = this.scenario.locations[this.state.player.locationId];
    const lines = [
      `═══════════════════════════════════════`,
      `  ${this.scenario.title}`,
      `  ${this.scenario.description}`,
      `═══════════════════════════════════════`,
      "",
      loc.firstVisitText ?? loc.description,
      "",
      this.formatLocationBrief(),
    ];
    return lines.join("\n");
  }

  async processTurn(playerInput: string): Promise<string> {
    if (this.state.gameOver) {
      return this.state.won
        ? "\n🏆 You've already won! The adventure is over.\n"
        : "\n💀 You are dead. The adventure is over.\n";
    }

    this.state.turnCount++;

    const worldContext = getVisibleContext(this.state, this.scenario);
    const recentHistory = buildHistoryContext(
      this.state.history.map((h) => ({
        playerInput: h.playerInput,
        narrative: h.narrative,
      })),
    );

    let response: LLMResponse;
    try {
      response = await this.llm.generateResponse(
        this.systemPrompt,
        worldContext,
        playerInput,
        recentHistory,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return `\n[Engine error: ${message}]\nTry again.\n`;
    }

    const appliedActions = [];
    for (const action of response.actions) {
      const result = applyAction(this.state, action, this.scenario);
      if (result.success) {
        appliedActions.push(action);
      }
    }

    const entry: HistoryEntry = {
      turn: this.state.turnCount,
      playerInput,
      narrative: response.narrative,
      actions: appliedActions,
    };
    this.state.history.push(entry);

    if (checkWinConditions(this.state, this.scenario)) {
      this.state.gameOver = true;
      this.state.won = true;
    }

    const output: string[] = [response.narrative];

    if (this.state.gameOver) {
      if (this.state.won) {
        output.push(
          "\n═══════════════════════════════════════",
          "  VICTORY!",
          "  You have completed: " + this.scenario.title,
          `  Turns: ${this.state.turnCount}`,
          "═══════════════════════════════════════",
        );
      } else {
        output.push(
          "\n═══════════════════════════════════════",
          "  GAME OVER",
          `  You survived ${this.state.turnCount} turns.`,
          "═══════════════════════════════════════",
        );
      }
    }

    return output.join("\n");
  }

  private formatLocationBrief(): string {
    const loc = this.scenario.locations[this.state.player.locationId];
    const exits = Object.keys(loc.exits).join(", ");
    return `Exits: ${exits}`;
  }
}
