export const TOOLS = [
  { id: "eu-landed-cost", label: "EU landed cost" },
  { id: "nordic-marketplace-profit", label: "Nordic marketplace" },
  { id: "nordic-returns-desk", label: "Nordic returns" },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];

export const TIERS = ["free", "starter", "pro"] as const;
export type Tier = (typeof TIERS)[number];

export function isToolId(value: string): value is ToolId {
  return TOOLS.some((tool) => tool.id === value);
}

export function isTier(value: string): value is Tier {
  return (TIERS as readonly string[]).includes(value);
}

export function toolLabel(id: string): string {
  return TOOLS.find((tool) => tool.id === id)?.label ?? id;
}
