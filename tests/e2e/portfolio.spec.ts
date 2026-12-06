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
      name: "Full-stack engineering for complex products.",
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
test("completes the bilingual project workflow with private media and immediate public updates", async ({
  page,
  context,
  request,
}, info) => {
  const token = testSession(info.project.name + (info.retry ? "-retry" : ""));
  await context.addCookies([
    { name: "portfolio-admin", value: token, url: "http://localhost:3317" },
  ]);
  await page.goto("/admin/media");
  const assets: string[] = [];
  for (const [index, filename] of ["hi-find.png", "book-app.png"].entries()) {
    const label = `Browser upload ${info.project.name} ${info.retry} ${index}`;
    await page
      .getByLabel("Choose or drop a file")
      .setInputFiles("assets/Projects Preview/" + filename);
    await page.getByLabel("Asset name").fill(label);
    await page.getByLabel("Alternative text in English").fill("Project view");
    await page.getByLabel("Alternative text in Armenian").fill("??????? ????");
    await page.getByRole("button", { name: "Upload file" }).click();
    await expect(page.getByText("File saved.")).toBeVisible();
    const path = await page
      .locator(".media-card")
      .filter({ hasText: label })
      .locator("code")
      .textContent();
    expect((await request.get(path + "?w=384")).status()).toBe(404);
    expect((await request.get(path + "?preview=1&w=384")).status()).toBe(401);
    expect((await page.request.get(path + "?preview=1&w=384")).status()).toBe(
      200,
    );
    assets.push(path!.split("/").at(-1)!);
  }
  await page.goto("/admin/projects/new");
  const name = `Browser project ${info.project.name} ${info.retry}`;
  const slug = `browser-project-${info.project.name}-${info.retry}`;
  const armenian = "????????? ???????";
  const fields = (field: string) =>
    page.getByRole("group", { name: field, exact: true });
  await page.getByLabel("URL slug").fill(slug);
  await fields("Title").getByLabel("English").fill(name);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("heading", { name: "Edit project" }),
  ).toBeVisible();
  const edit = page.url();
  const preview = await page
    .getByRole("link", { name: "Preview project" })
    .getAttribute("href");
  const publicRoute = `/en/projects/${slug}`;
  const armenianRoute = `/am/projects/${slug}`;
  expect((await request.get(publicRoute)).status()).toBe(404);
  expect((await request.get(preview!, { maxRedirects: 0 })).status()).toBe(307);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText(/Before publishing, add/)).toBeVisible();
  await fields("Summary")
    .getByLabel("English")
    .fill("Browser workflow summary.");
  await fields("Title").getByLabel("Armenian").fill(armenian);
  await fields("Summary")
    .getByLabel("Armenian")
    .fill("??????? ???????????????");
  await page.getByLabel("Cover image").selectOption(assets[0]);
  await page.getByLabel("Add existing image").selectOption(assets[1]);
  await page.getByLabel("Type of work").selectOption("independent");
  await page.getByLabel("AI", { exact: true }).check();
  const submitted = page.waitForRequest(
    (req) => req.method() === "POST" && Boolean(req.headers()["next-action"]),
  );
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  const action = await submitted;
  const rejected = await request.post(edit, {
    headers: {
      "next-action": action.headers()["next-action"],
      "content-type": action.headers()["content-type"],
      origin: "http://localhost:3317",
    },
    data: action.postDataBuffer()!,
    maxRedirects: 0,
  });
  expect(rejected.headers()["x-action-redirect"]).toContain("/admin/login");
  const crossOrigin = await page.request.post(edit, {
    headers: {
      "next-action": action.headers()["next-action"],
      "content-type": action.headers()["content-type"],
      origin: "https://foreign.example",
    },
    data: action.postDataBuffer()!,
    maxRedirects: 0,
  });
  expect(crossOrigin.status()).toBe(403);
  expect(
    await (await page.request.get(preview! + "?locale=am")).text(),
  ).toContain(armenian);
  await page.getByLabel("Automatically save this draft").check();
  await fields("Summary")
    .getByLabel("English")
    .fill("Draft saved from the editor.");
  await expect(
    page.getByText(/Draft saved automatically|Saved\./).last(),
  ).toBeVisible();
  await expect
    .poll(async () =>
      (await (await page.request.get(preview!)).text()).includes(
        "Draft saved from the editor.",
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Unpublish", exact: true }),
  ).toBeVisible();
  expect((await request.get(publicRoute)).status()).toBe(200);
  expect(await (await request.get(armenianRoute)).text()).toContain(armenian);
  expect(
    await (
      await request.get(
        "/en/projects?kind=independent&format=ai&q=" +
          slug.replaceAll("-", "+"),
      )
    ).text(),
  ).toContain(name);
  for (const id of assets)
    expect((await request.get("/api/media/" + id + "?w=384")).status()).toBe(
      200,
    );
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    armenianRoute,
  );
  await fields("Summary")
    .getByLabel("English")
    .fill("Updated after publication.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect
    .poll(async () =>
      (await (await request.get(publicRoute)).text()).includes(
        "Updated after publication.",
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Publish", exact: true }),
  ).toBeVisible();
  expect((await request.get(publicRoute)).status()).toBe(404);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
    armenianRoute,
  );
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await page.getByRole("button", { name: "Restore as draft" }).click();
  await expect(
    page.getByRole("button", { name: "Publish", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/projects?q=" + encodeURIComponent(name));
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(1);
  await page.getByRole("checkbox", { name: "Select " + name }).check();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Apply to 1" }).click();
  await expect(page.getByRole("status")).toContainText("1 project updated.");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto(edit);
  await expect(page).toHaveURL(/\/admin\/login$/);
});
