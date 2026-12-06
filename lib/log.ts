export function reportError(event: string, error: unknown) {
  console.error(
    JSON.stringify({
      level: "error",
      event,
      kind: error instanceof Error ? error.name : "UnknownError",
    }),
  );
}
