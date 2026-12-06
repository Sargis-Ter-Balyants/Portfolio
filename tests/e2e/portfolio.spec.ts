import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { testSession } from "../e2e-fixtures";

test("loads the portfolio, switches theme and locale, and downloads the CV", async ({
  page,
  isMobile,
  request,
}, info) => {
  await page.goto("/en");
  await expect(
    page.getByRole("heading", {
      name: "Building software that solves real problems.",
    }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.screenshot({
    path: `test-results/home-${info.project.name}-dark.png`,
    fullPage: true,
  });
  const violations = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.violations.map((item) => item.id)).toEqual([]);
  if (isMobile) {
    await page.getByRole("button", { name: "Navigation menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(
      page.getByRole("button", { name: "Navigation menu" }),
    ).toBeFocused();
  }
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.goto("/en/projects?q=Canvas");
  await page.getByRole("link", { name: /Language.*Հայերեն/ }).click();
  await expect(page).toHaveURL(/\/am\/projects\?q=Canvas$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "hy");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("heading", { name: "Նախագծեր" })).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations.map((x) => x.id),
  ).toEqual([]);
  await page.screenshot({
    path: `test-results/catalog-${info.project.name}-hy-light.png`,
    fullPage: true,
  });
  const cv = await request.get("/cv");
  expect(cv.ok()).toBe(true);
  expect((await cv.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
test("filters the real catalog and renders project details", async ({
  page,
}) => {
  await page.goto("/en/projects");
  await page
    .getByRole("searchbox", { name: "Search" })
    .fill("Pathfinding Visualization");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/q=Pathfinding\+Visualization/);
  await expect(
    page.getByRole("heading", { name: "Pathfinding Visualization", level: 2 }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Pathfinding Visualization/ }).click();
  await expect(
    page.getByRole("heading", { name: "Pathfinding Visualization" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Live site" })).toBeVisible();
  await page.goto("/en/projects/absent");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
test("submits a contact inquiry and lets the user retry failures", async ({
  page,
}) => {
  await page.goto("/en/contact");
  await page.getByLabel("Name", { exact: true }).fill("Browser Test");
  await page.getByLabel("Email").fill("visitor@example.com");
  await page.getByLabel("Subject").fill("Browser contact test");
  await page
    .getByLabel("Message", { exact: true })
    .fill("Testing contact persistence from a browser.");
  await page.route(
    "/api/contact",
    (route) => route.fulfill({ status: 503, json: { error: "unavailable" } }),
    { times: 1 },
  );
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "The message could not be sent. Please try again.",
  );
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Your message has been received.",
  );
  await expect(page.getByLabel("Subject")).toHaveValue("");
});
test("rejects anonymous or expired admin sessions and protects direct endpoints", async ({
  page,
  context,
  request,
}) => {
  await page.goto("/admin/projects");
  await expect(page).toHaveURL(/\/admin\/login$/);
  expect((await request.post("/api/admin/media")).status()).toBe(401);
  expect((await request.post("/en/api/admin/register")).status()).toBe(404);
  expect((await request.get("/api/media/abc")).status()).toBe(404);
  const login = await request.get("/admin/login");
  expect(login.headers()["cache-control"]).toContain("no-store");
  expect(login.headers()["content-security-policy"]).toContain(
    "strict-dynamic",
  );
  const oauth = await request.post("/api/auth/github", {
    headers: { origin: "http://localhost:3317" },
    maxRedirects: 0,
  });
  expect(oauth.status()).toBe(303);
  expect(
    new URL(oauth.headers().location).searchParams.get("code_challenge_method"),
  ).toBe("S256");
  const callback = await request.get(
    "/api/auth/github/callback?code=invalid&state=invalid",
    { maxRedirects: 0 },
  );
  expect(callback.headers().location).toContain("/admin/login?error=oauth");
  await context.addCookies([
    {
      name: "portfolio-admin",
      value: testSession("expired"),
      url: "http://localhost:3317",
    },
  ]);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});
test("edits, previews, publishes and archives a project, uploads media, and logs out", async ({
  page,
  context,
}, info) => {
  const token = testSession(info.project.name + (info.retry ? "-retry" : ""));
  await context.addCookies([
    { name: "portfolio-admin", value: token, url: "http://localhost:3317" },
  ]);
  await page.goto("/admin/projects/new");
  const name = `Browser project ${info.project.name} ${info.retry}`;
  const slug = `browser-project-${info.project.name}-${info.retry}`;
  await page.getByLabel("URL slug").fill(slug);
  await page
    .getByRole("group", { name: "Title", exact: true })
    .getByLabel("English")
    .fill(name);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("heading", { name: "Edit project" }),
  ).toBeVisible();
  const edit = page.url();
  const preview = await page
    .getByRole("link", { name: "Preview project" })
    .getAttribute("href");
  expect(preview).toBeTruthy();
  const publicRoute = `/en/projects/${slug}`;
  expect((await page.request.get(publicRoute)).status()).toBe(404);
  const privateView = await page.request.get(preview!);
  expect(await privateView.text()).toContain(name);
  await page
    .getByRole("group", { name: "Summary", exact: true })
    .getByLabel("English")
    .fill("Browser workflow summary.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Unpublish", exact: true }),
  ).toBeVisible();
  expect((await page.request.get(publicRoute)).status()).toBe(200);
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Publish", exact: true }),
  ).toBeVisible();
  expect((await page.request.get(publicRoute)).status()).toBe(404);
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Restore as draft" }),
  ).toBeVisible();
  await page.goto("/admin/media");
  await page
    .getByLabel("Choose or drop a file")
    .setInputFiles("assets/Projects Preview/hi-find.png");
  await page
    .getByLabel("Asset name")
    .fill(`Browser upload ${info.project.name}`);
  await page
    .getByLabel("Alternative text in English")
    .fill("Catalog screen capture");
  await page.getByRole("button", { name: "Upload file" }).click();
  await expect(page.getByText("File saved.")).toBeVisible();
  const asset = await page
    .locator(".media-card")
    .filter({ hasText: `Browser upload ${info.project.name}` })
    .locator("code")
    .textContent();
  expect((await page.request.get(`${asset}?w=384`)).status()).toBe(404);
  expect((await page.request.get(`${asset}?preview=1&w=384`)).status()).toBe(
    200,
  );
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto(edit);
  await expect(page).toHaveURL(/\/admin\/login$/);
});
