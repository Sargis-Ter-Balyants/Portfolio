import { invalidEnvironment } from "@/lib/environment";
export function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build"
  )
    return;
  const issues = invalidEnvironment();
  if (issues.length)
    throw new Error("Invalid portfolio configuration: " + issues.join(", "));
}
