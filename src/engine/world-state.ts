/**
 * Runtime world state — single source of truth for the game world.
 * The LLM never mutates this directly; only the engine does through validated actions.
 */

import type { ScenarioDefinition } from "../scenario/types.js";

export interface WorldState {
  turnCount: number;
  player: PlayerState;
  locations: Map<string, LocationState>;
  items: Map<string, ItemState>;
  npcs: Map<string, NpcState>;
  flags: Map<string, boolean>;
  history: HistoryEntry[];
  gameOver: boolean;
  won: boolean;
}

export interface PlayerState {
  locationId: string;
  inventory: string[];
  health: number;
  maxHealth: number;
}

export interface LocationState {
  id: string;
  visited: boolean;
  items: string[];
  npcs: string[];
  locked: boolean;
  flags: Record<string, boolean>;
}

export interface ItemState {
  id: string;
  locationId: string | null;
  hidden: boolean;
  consumed: boolean;
}

export interface NpcState {
  id: string;
  locationId: string;
  alive: boolean;
  hostility: "friendly" | "neutral" | "hostile";
  talkedTo: boolean;
  memory: string[];
}

export interface HistoryEntry {
  turn: number;
  playerInput: string;
  narrative: string;
  actions: GameAction[];
}

export type GameAction =
  | { type: "move"; direction: string; targetLocation: string }
  | { type: "take"; itemId: string }
  | { type: "drop"; itemId: string }
  | { type: "use"; itemId: string; targetId?: string }
  | { type: "talk"; npcId: string }
  | { type: "attack"; npcId: string }
  | { type: "look" }
  | { type: "inventory" }
  | { type: "set_flag"; flag: string; value: boolean }
  | { type: "reveal_item"; itemId: string }
  | { type: "unlock"; locationId: string }
  | { type: "damage_player"; amount: number }
  | { type: "heal_player"; amount: number }
  | { type: "npc_dies"; npcId: string }
  | { type: "none" };

export function initWorldState(scenario: ScenarioDefinition): WorldState {
  const locations = new Map<string, LocationState>();
  for (const [id, loc] of Object.entries(scenario.locations)) {
    locations.set(id, {
      id,
      visited: id === scenario.player.locationId,
      items: loc.items ? [...loc.items] : [],
      npcs: loc.npcs ? [...loc.npcs] : [],
      locked: loc.locked ?? false,
      flags: loc.flags ? { ...loc.flags } : {},
    });
  }

  const items = new Map<string, ItemState>();
  for (const [id, item] of Object.entries(scenario.items)) {
    let locationId: string | null = null;
    if (scenario.player.inventory.includes(id)) {
      locationId = null;
    } else {
      for (const [locId, loc] of Object.entries(scenario.locations)) {
        if (loc.items?.includes(id)) {
          locationId = locId;
          break;
        }
      }
    }
    items.set(id, {
      id,
      locationId,
      hidden: item.hidden ?? false,
      consumed: false,
    });
  }

  const npcs = new Map<string, NpcState>();
  for (const [id, npc] of Object.entries(scenario.npcs)) {
    let locationId = "";
    for (const [locId, loc] of Object.entries(scenario.locations)) {
      if (loc.npcs?.includes(id)) {
        locationId = locId;
        break;
      }
    }
    npcs.set(id, {
      id,
      locationId,
      alive: true,
      hostility: npc.hostility,
      talkedTo: false,
      memory: [],
    });
  }

  return {
    turnCount: 0,
    player: {
      locationId: scenario.player.locationId,
      inventory: [...scenario.player.inventory],
      health: scenario.player.health,
      maxHealth: scenario.player.maxHealth,
    },
    locations,
    items,
    npcs,
    flags: new Map(),
    history: [],
    gameOver: false,
    won: false,
  };
}

export function getVisibleContext(state: WorldState, scenario: ScenarioDefinition): string {
  const loc = state.locations.get(state.player.locationId)!;
  const locDef = scenario.locations[state.player.locationId];
  const lines: string[] = [];

  lines.push(`## Current Location: ${locDef.name}`);
  lines.push(locDef.description);

  if (!loc.visited && locDef.firstVisitText) {
    lines.push(locDef.firstVisitText);
  }

  const exits = Object.entries(locDef.exits)
    .map(([dir, targetId]) => {
      const targetLoc = scenario.locations[targetId];
      const targetState = state.locations.get(targetId)!;
      const locked = targetState.locked ? " (locked)" : "";
      return `  - ${dir}: ${targetLoc.name}${locked}`;
    })
    .join("\n");
  if (exits) lines.push(`\nExits:\n${exits}`);

  const visibleItems = loc.items
    .filter((id) => {
      const itemState = state.items.get(id);
      return itemState && !itemState.hidden && !itemState.consumed;
    })
    .map((id) => `  - ${scenario.items[id].name}: ${scenario.items[id].description}`);
  if (visibleItems.length > 0) lines.push(`\nItems here:\n${visibleItems.join("\n")}`);

  const presentNpcs = loc.npcs
    .filter((id) => {
      const npcState = state.npcs.get(id);
      return npcState && npcState.alive;
    })
    .map((id) => {
      const npcDef = scenario.npcs[id];
      return `  - ${npcDef.name}: ${npcDef.description}`;
    });
  if (presentNpcs.length > 0) lines.push(`\nCharacters here:\n${presentNpcs.join("\n")}`);

  const inv = state.player.inventory.map((id) => scenario.items[id]?.name ?? id);
  lines.push(`\nInventory: ${inv.length > 0 ? inv.join(", ") : "(empty)"}`);
  lines.push(`Health: ${state.player.health}/${state.player.maxHealth}`);

  return lines.join("\n");
}

export function applyAction(
  state: WorldState,
  action: GameAction,
  scenario: ScenarioDefinition,
): { success: boolean; reason?: string } {
  switch (action.type) {
    case "none":
    case "look":
    case "inventory":
      return { success: true };

    case "move": {
      const locDef = scenario.locations[state.player.locationId];
      const targetId = locDef.exits[action.direction];
      if (!targetId) return { success: false, reason: `No exit "${action.direction}" here.` };
      const targetState = state.locations.get(targetId)!;
      if (targetState.locked) return { success: false, reason: `That way is locked.` };
      state.player.locationId = targetId;
      targetState.visited = true;
      return { success: true };
    }

    case "take": {
      const itemState = state.items.get(action.itemId);
      if (!itemState) return { success: false, reason: "Item doesn't exist." };
      const itemDef = scenario.items[action.itemId];
      if (!itemDef.portable) return { success: false, reason: "You can't take that." };
      if (itemState.locationId !== state.player.locationId)
        return { success: false, reason: "That item isn't here." };
      if (itemState.hidden) return { success: false, reason: "You don't see that." };
      itemState.locationId = null;
      state.player.inventory.push(action.itemId);
      const loc = state.locations.get(state.player.locationId)!;
      loc.items = loc.items.filter((id) => id !== action.itemId);
      return { success: true };
    }

    case "drop": {
      const idx = state.player.inventory.indexOf(action.itemId);
      if (idx === -1) return { success: false, reason: "You don't have that." };
      state.player.inventory.splice(idx, 1);
      const itemState = state.items.get(action.itemId)!;
      itemState.locationId = state.player.locationId;
      state.locations.get(state.player.locationId)!.items.push(action.itemId);
      return { success: true };
    }

    case "use": {
      const itemDef = scenario.items[action.itemId];
      if (!itemDef) return { success: false, reason: "Item doesn't exist." };
      if (!state.player.inventory.includes(action.itemId))
        return { success: false, reason: "You don't have that item." };
      return { success: true };
    }

    case "talk": {
      const npcState = state.npcs.get(action.npcId);
      if (!npcState || !npcState.alive) return { success: false, reason: "Nobody by that name here." };
      if (npcState.locationId !== state.player.locationId)
        return { success: false, reason: "They're not here." };
      npcState.talkedTo = true;
      return { success: true };
    }

    case "attack": {
      const npcState = state.npcs.get(action.npcId);
      if (!npcState || !npcState.alive) return { success: false, reason: "Nobody to attack." };
      if (npcState.locationId !== state.player.locationId)
        return { success: false, reason: "They're not here." };
      return { success: true };
    }

    case "set_flag": {
      state.flags.set(action.flag, action.value);
      return { success: true };
    }

    case "reveal_item": {
      const itemState = state.items.get(action.itemId);
      if (!itemState) return { success: false, reason: "Item doesn't exist." };
      itemState.hidden = false;
      return { success: true };
    }

    case "unlock": {
      const locState = state.locations.get(action.locationId);
      if (!locState) return { success: false, reason: "Location doesn't exist." };
      const locDef = scenario.locations[action.locationId];
      if (locDef.unlockRequires && !state.player.inventory.includes(locDef.unlockRequires)) {
        return { success: false, reason: "You don't have the required item." };
      }
      locState.locked = false;
      return { success: true };
    }

    case "damage_player": {
      state.player.health = Math.max(0, state.player.health - action.amount);
      if (state.player.health <= 0) {
        state.gameOver = true;
        state.won = false;
      }
      return { success: true };
    }

    case "heal_player": {
      state.player.health = Math.min(state.player.maxHealth, state.player.health + action.amount);
      return { success: true };
    }

    case "npc_dies": {
      const npcState = state.npcs.get(action.npcId);
      if (!npcState) return { success: false, reason: "NPC doesn't exist." };
      npcState.alive = false;
      return { success: true };
    }

    default:
      return { success: false, reason: "Unknown action." };
  }
}

export function checkWinConditions(state: WorldState, scenario: ScenarioDefinition): boolean {
  return scenario.winConditions.every((cond) => {
    switch (cond.type) {
      case "item_in_inventory":
        return state.player.inventory.includes(cond.target);
      case "location_reached":
        return state.player.locationId === cond.target;
      case "flag_set":
        return state.flags.get(cond.target) === true;
      case "npc_defeated": {
        const npc = state.npcs.get(cond.target);
        return npc ? !npc.alive : false;
      }
    }
  });
}
