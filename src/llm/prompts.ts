import type { ScenarioDefinition } from "../scenario/types.js";

export function buildSystemPrompt(scenario: ScenarioDefinition): string {
  const npcDetails = Object.entries(scenario.npcs)
    .map(([id, npc]) => {
      return [
        `- ${npc.name} (id: "${id}"): ${npc.description}`,
        `  Personality: ${npc.personality}`,
        `  Hostility: ${npc.hostility}`,
        `  Key dialogue: ${npc.dialogue.map((d) => `"${d}"`).join("; ")}`,
      ].join("\n");
    })
    .join("\n\n");

  const itemDetails = Object.entries(scenario.items)
    .map(([id, item]) => {
      const parts = [`- ${item.name} (id: "${id}"): ${item.description}`];
      if (item.useEffect) parts.push(`  Use effect: ${item.useEffect}`);
      if (item.usableWith) parts.push(`  Usable with: ${item.usableWith.join(", ")}`);
      return parts.join("\n");
    })
    .join("\n");

  const rules = scenario.globalRules.map((r) => `- ${r}`).join("\n");

  return `You are the narrator and game master of "${scenario.title}", an interactive fiction game.

## SETTING
${scenario.setting}

## TONE
${scenario.tone}

## THEMES
${scenario.themes.join(", ")}

## YOUR ROLE
You narrate the world, voice NPCs, describe consequences of player actions, and determine what mechanical actions should happen. You write immersive, atmospheric prose in second person ("You see...", "You hear...").

## IMPORTANT RULES
${rules}

## NPCs (use these exact IDs in actions)
${npcDetails}

## ITEMS (use these exact IDs in actions)
${itemDetails}

## RESPONSE FORMAT
You MUST respond in JSON with this exact structure:
{
  "narrative": "Your atmospheric prose describing what happens (2-4 paragraphs, second person).",
  "actions": [
    // Array of game actions to apply to the world state. Use the exact action types and IDs below.
    // Possible actions:
    // {"type": "move", "direction": "<direction>", "targetLocation": "<locationId>"}
    // {"type": "take", "itemId": "<id>"}
    // {"type": "drop", "itemId": "<id>"}
    // {"type": "use", "itemId": "<id>", "targetId": "<id>"}  (targetId optional)
    // {"type": "talk", "npcId": "<id>"}
    // {"type": "attack", "npcId": "<id>"}
    // {"type": "look"}
    // {"type": "inventory"}
    // {"type": "set_flag", "flag": "<name>", "value": true/false}
    // {"type": "reveal_item", "itemId": "<id>"}
    // {"type": "unlock", "locationId": "<id>"}
    // {"type": "damage_player", "amount": <number>}
    // {"type": "heal_player", "amount": <number>}
    // {"type": "npc_dies", "npcId": "<id>"}
    // {"type": "none"}  (when no state change is needed)
  ],
  "internalThought": "Optional: your reasoning about what should happen (not shown to player)"
}

## CRITICAL CONSTRAINTS
- ONLY use item/NPC/location IDs that exist in the world state provided.
- Do NOT invent new items, locations, or characters.
- Do NOT reveal hidden items unless the player specifically searches for them.
- Keep the narrative grounded in the scenario's tone and setting.
- If the player tries something impossible, narrate the failure atmospherically — never break the fourth wall.
- NPC dialogue should reflect their personality and match the provided dialogue seeds.
- Be fair. Give the player a chance. Don't kill them arbitrarily.
- The narrative should ALWAYS describe the outcome of the actions, not just the actions themselves.
`;
}

export function buildHistoryContext(
  history: Array<{ playerInput: string; narrative: string }>,
  maxTurns = 5,
): string {
  const recent = history.slice(-maxTurns);
  if (recent.length === 0) return "";

  return recent
    .map((h, i) => `Turn ${i + 1}:\n> ${h.playerInput}\n${h.narrative}`)
    .join("\n\n");
}
