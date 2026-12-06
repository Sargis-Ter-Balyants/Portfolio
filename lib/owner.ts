export function ownerAllowed(
  provider: unknown,
  identity: unknown,
  configured: string | undefined,
): identity is string {
  return (
    provider === "github" &&
    typeof identity === "string" &&
    /^[1-9]\d*$/.test(identity) &&
    identity === configured
  );
}
