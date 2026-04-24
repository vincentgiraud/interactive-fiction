/**
 * Scenario definition types — the contract between authored content and the engine.
 */

export interface ScenarioDefinition {
  id: string;
  title: string;
  author: string;
  description: string;
  setting: string;
  tone: string;
  themes: string[];
  locations: Record<string, LocationDef>;
  items: Record<string, ItemDef>;
  npcs: Record<string, NpcDef>;
  player: PlayerStart;
  winConditions: WinCondition[];
  globalRules: string[];
}

export interface LocationDef {
  name: string;
  description: string;
  exits: Record<string, string>;
  items?: string[];
  npcs?: string[];
  locked?: boolean;
  unlockRequires?: string;
  firstVisitText?: string;
  flags?: Record<string, boolean>;
}

export interface ItemDef {
  name: string;
  description: string;
  portable: boolean;
  hidden?: boolean;
  usableWith?: string[];
  useEffect?: string;
}

export interface NpcDef {
  name: string;
  description: string;
  personality: string;
  dialogue: string[];
  hostility: "friendly" | "neutral" | "hostile";
  inventory?: string[];
  movesFreely?: boolean;
}

export interface PlayerStart {
  locationId: string;
  inventory: string[];
  health: number;
  maxHealth: number;
}

export interface WinCondition {
  type: "item_in_inventory" | "location_reached" | "flag_set" | "npc_defeated";
  target: string;
  description: string;
}
