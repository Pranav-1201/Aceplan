// The parts of Deno that the functions use, for `npm run typecheck` (tsconfig.functions.json).
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};
