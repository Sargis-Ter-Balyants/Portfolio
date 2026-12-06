import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const root = process.argv[2] || "test-results/phase2";
const base = "http://localhost:3317";
const token = createHash("sha256")
  .update("portfolio-e2e-fixture-desktop")
  .digest("base64url");
const viewports = {
  desktop: { width: 1440, height: 1000 },
  tablet: { width: 820, height: 1080 },
  mobile: { width: 390, height: 844 },
};
const publicPages = {
  home: "",
  projects: "/projects",
  detail: "/projects/hi-find",
  about: "/about",
  experience: "/experience",
  contact: "/contact",
  privacy: "/privacy",
};
const adminPages = {
  login: "/admin/login",
  overview: "/admin",
  projects: "/admin/projects",
  editor: "/admin/projects/new",
  media: "/admin/media",
  categories: "/admin/categories",
  technologies: "/admin/technologies",
  profile: "/admin/profile",
  experience: "/admin/experience",
  skillCategories: "/admin/skill-groups",
  skills: "/admin/skills",
  inbox: "/admin/inbox",
  settings: "/admin/settings",
  activity: "/admin/activity",
};
await mkdir(root, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
});
const results = [];

try {
  for (const [device, viewport] of Object.entries(viewports)) {
    const context = await browser.newContext({
      viewport,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    let screenshotError;
    page.on("pageerror", (error) => {
      screenshotError = error.message;
    });
    async function capture(route, key) {
      screenshotError = undefined;
      const response = await page.goto(base + route, {
        waitUntil: "networkidle",
      });
      await page.screenshot({
        path: root + "/" + key + ".png",
        animations: "disabled",
      });
      const { overflow, language } = await page.evaluate(() => ({
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        language: document.documentElement.lang,
      }));
      results.push({
        key,
        route,
        status: response?.status(),
        overflow,
        language,
        error: screenshotError,
      });
    }
    for (const theme of ["dark", "light"]) {
      await context.clearCookies();
      await context.addCookies([
        { url: base, name: "portfolio-theme", value: theme },
      ]);
      for (const locale of ["en", "am"]) {
        for (const [key, route] of Object.entries(publicPages)) {
          await capture(
            "/" + locale + route,
            [device, theme, locale, key].join("-"),
          );
        }
      }
      await capture(
        adminPages.login,
        [device, theme, "admin", "login"].join("-"),
      );
      await context.addCookies([
        { url: base, name: "portfolio-admin", value: token },
      ]);
      for (const [key, route] of Object.entries(adminPages).filter(
        ([key]) => key !== "login",
      )) {
        if (key === "activity" && root.includes("before")) continue;
        await capture(route, [device, theme, "admin", key].join("-"));
      }
      await page.goto(base + "/admin/projects?q=Hi+Find");
      const project = page.getByRole("link", { name: "Hi Find", exact: true });
      if (await project.count()) {
        await project.click();
        const href = await page
          .getByRole("link", { name: "Preview project" })
          .getAttribute("href");
        if (href) {
          await capture(href, [device, theme, "admin", "preview-en"].join("-"));
          await capture(
            href + "?locale=am",
            [device, theme, "admin", "preview-hy"].join("-"),
          );
        }
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  await writeFile(
    root + "/review.json",
    JSON.stringify(results, null, 2) + "\n",
  );
}
console.log(
  JSON.stringify(
    {
      captures: results.length,
      findings: results.filter(
        (page) => page.overflow > 1 || page.error || page.status !== 200,
      ),
    },
    null,
    2,
  ),
);
