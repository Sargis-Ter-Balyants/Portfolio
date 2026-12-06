import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const out = process.argv[2] || "test-results/phase2/performance";
const routes = {
  legacy: [
    "http://localhost:3322/en",
    "http://localhost:3322/en/projects",
    "http://localhost:3322/en/contact-me",
  ],
  redesigned: [
    "http://localhost:3317/en",
    "http://localhost:3317/en/projects",
    "http://localhost:3317/en/contact",
    "http://localhost:3317/en/projects/hi-find",
    "http://localhost:3317/am/projects",
  ],
};
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
});
const output = {};
try {
  for (const [build, urls] of Object.entries(routes)) {
    for (const url of urls) {
      const sample = [];
      for (let run = 0; run < 5; run++) {
        const context = await browser.newContext({
          viewport: { width: 412, height: 823 },
        });
        const page = await context.newPage();
        const response = await page.goto(url, { waitUntil: "load" });
        if (response?.status() !== 200)
          throw new Error("Benchmark route failed: " + url);
        sample.push(
          await page.evaluate(() => {
            const entry = performance.getEntriesByType("navigation")[0];
            return Math.round(entry.responseStart - entry.startTime);
          }),
        );
        if (
          run === 0 &&
          build === "legacy" &&
          (new URL(url).pathname === "/en" ||
            new URL(url).pathname === "/en/projects")
        ) {
          await page.screenshot({
            path:
              out +
              "/legacy-" +
              (url.endsWith("/projects") ? "catalog" : "home") +
              ".png",
          });
        }
        await context.close();
      }
      output[build + " " + new URL(url).pathname] = {
        samplesMs: sample,
        medianMs: [...sample].sort((a, b) => a - b)[2],
      };
    }
  }
} finally {
  await browser.close();
}
await writeFile(
  out + "/navigation-ttfb.json",
  JSON.stringify(output, null, 2) + "\n",
);
