// Types for app-channel.mjs, imported by e2e/scripts/dev-stack.ts and app-shot.ts.
export declare function stateFolder(env?: Record<string, string | undefined>): string;
export declare function channelPath(state: string, platform?: string): string;
export declare function ask(path: string, request: unknown): Promise<unknown>;
export declare function serve(
  path: string,
  answer: (request: unknown) => Promise<unknown>,
): Promise<{ close: () => Promise<void> }>;
