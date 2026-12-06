import { existsSync } from "node:fs";
import { deploymentStage, invalidEnvironment } from "../lib/environment";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const issues = invalidEnvironment();
console.log(
  JSON.stringify(
    {
      stage: deploymentStage(),
      ready: issues.length === 0,
      invalidOrMissing: issues,
    },
    null,
    2,
  ),
);
if (issues.length) process.exitCode = 1;
