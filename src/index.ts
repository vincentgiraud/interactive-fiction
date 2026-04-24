import "dotenv/config";
import * as fs from "node:fs";
import * as path from "node:path";
import { GameEngine } from "./engine/game-engine.js";
import { TerminalUI } from "./ui/terminal.js";
import type { ScenarioDefinition } from "./scenario/types.js";

async function main() {
  const ui = new TerminalUI();

  // Azure OpenAI config — uses Entra ID via DefaultAzureCredential
  // (az login, VS Code, managed identity, etc.)
  const endpoint =
    process.env.AZURE_OPENAI_ENDPOINT ??
    "https://fo-pod.services.ai.azure.com/api/projects/pr-pod/openai/v1/";
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-5.4-1";

  // Load scenario
  const scenarioArg = process.argv[2] ?? "haunted-manor";
  const scenarioPath = path.resolve("scenarios", `${scenarioArg}.json`);

  if (!fs.existsSync(scenarioPath)) {
    ui.print(`Error: Scenario not found: ${scenarioPath}`);
    ui.print("Available scenarios:");
    const scenarioDir = path.resolve("scenarios");
    if (fs.existsSync(scenarioDir)) {
      for (const file of fs.readdirSync(scenarioDir)) {
        if (file.endsWith(".json")) {
          ui.print(`  - ${file.replace(".json", "")}`);
        }
      }
    }
    process.exit(1);
  }

  const scenarioData = JSON.parse(fs.readFileSync(scenarioPath, "utf-8")) as ScenarioDefinition;

  const engine = new GameEngine(scenarioData, {
    endpoint,
    deployment,
  });

  // Show intro
  ui.print("");
  ui.print(engine.getIntroText());
  ui.printHelp();
  ui.printSeparator();

  // Game loop
  while (!engine.state.gameOver) {
    const input = await ui.prompt();

    if (!input) continue;

    if (input.toLowerCase() === "quit" || input.toLowerCase() === "exit") {
      ui.print("\nFarewell, adventurer. The manor remembers you.\n");
      break;
    }

    if (input.toLowerCase() === "help") {
      ui.printHelp();
      continue;
    }

    ui.print("\n...\n");

    const response = await engine.processTurn(input);

    ui.printSeparator();
    ui.print(response);
    ui.printSeparator();
  }

  ui.close();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
