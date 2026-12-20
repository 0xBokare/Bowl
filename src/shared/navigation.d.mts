import registry from "./providers.json";
export const providers: typeof registry;
export const defaultProvider: keyof typeof registry;
export function promptFor(provider: string): string;
export function direct(value: string): string;
export function addressTarget(
  value: string,
  settings: { searchEngine: string },
): string;

export const shellTarget: typeof addressTarget;
