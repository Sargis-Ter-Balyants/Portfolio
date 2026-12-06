import { randomUUID } from "node:crypto";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import {
  contactType,
  emptyProject,
  filtersType,
  isHttpUrl,
  local,
  projectType,
  slugify,
} from "../../lib/content";
import { prepareMedia } from "../../lib/media";
import { ownerAllowed } from "../../lib/owner";
import { migrate, normalize, readExport } from "../../scripts/migration";
import am from "../../messages/am.json";
import en from "../../messages/en.json";

describe("content validation", () => {
  test("accepts a single translation and falls back predictably", () => {
    const data = {
      ...emptyProject(),
      slug: "notes",
      title: { en: "Notes", am: "" },
    };
    expect(projectType.safeParse(data).success).toBe(true);
    expect(local(data.title, "am")).toBe("Notes");
    expect(
      projectType.safeParse({ ...data, legacyId: "should fail" }).success,
    ).toBe(false);
    expect(
      projectType.safeParse({ ...data, start: "2025-01", end: "2020-10" })
        .success,
    ).toBe(false);
  });
  test("normalizes slugs and rejects dangerous link schemes", () => {
    expect(slugify(" Café / Canvas!! ")).toBe("cafe-canvas");
    expect(isHttpUrl("https://example.com/path")).toBe(true);
    for (const url of [
      "javascript:alert(1)",
      "data:image/svg+xml,",
      "//example.com",
      "https://name:pw@example.com",
      "https:\\example.com",
    ])
      expect(isHttpUrl(url)).toBe(false);
    expect(
      filtersType.parse({ q: ["invalid"], page: "-1", phase: "invalid" }),
    ).toMatchObject({ q: "", page: 1, phase: "" });
  });
  test("both languages expose the same UI keys", () => {
    expect(Object.keys(am)).toEqual(Object.keys(en));
    for (const name of Object.keys(am) as (keyof typeof am)[])
      expect(Object.keys(am[name])).toEqual(Object.keys(en[name]));
  });
  test("validates contact fields and ignores injection-shaped input", () => {
    const data = {
      name: "Ada",
      email: "ADA@example.com",
      subject: "Hello",
      message: "A detailed message.",
      requestId: randomUUID(),
    };
    expect(contactType.parse(data).email).toBe("ada@example.com");
    expect(contactType.safeParse({ ...data, email: { $gt: "" } }).success).toBe(
      false,
    );
    expect(
      contactType.safeParse({ ...data, subject: "Hello\r\nInjected" }).success,
    ).toBe(false);
  });
  test("checks the immutable GitHub account ID", () => {
    expect(ownerAllowed("github", "1234", "1234")).toBe(true);
    expect(ownerAllowed("github", "1235", "1234")).toBe(false);
    expect(ownerAllowed("other", "1234", "1234")).toBe(false);
    expect(ownerAllowed("github", undefined, undefined)).toBe(false);
  });
});
test("transcodes real images and rejects a mismatched signature", async () => {
  const bytes = await sharp({
    create: { width: 22, height: 16, channels: 3, background: "#038" },
  })
    .png()
    .toBuffer();
  const asset = await prepareMedia(bytes, "cover.png", "image/png");
  expect(asset).toMatchObject({ width: 22, height: 16, mime: "image/webp" });
  await expect(
    prepareMedia(bytes, "cover.jpg", "image/jpeg"),
  ).rejects.toThrow();
  await expect(
    prepareMedia(Buffer.from("<svg/>"), "cover.svg", "image/svg+xml"),
  ).rejects.toThrow();
});
test("accepts a passive PDF and rejects automatic actions", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  await expect(
    prepareMedia(Buffer.from(await pdf.save()), "cv.pdf", "application/pdf"),
  ).resolves.toMatchObject({ mime: "application/pdf" });
  pdf.catalog.set(PDFName.of("OpenAction"), PDFString.of("example"));
  await expect(
    prepareMedia(Buffer.from(await pdf.save()), "cv.pdf", "application/pdf"),
  ).rejects.toThrow("Active PDF");
});
test("dry-runs every legacy export row with browser-visible publication semantics", async () => {
  const rows = await readExport();
  expect(normalize(rows[1], false).input.status).toBe("published");
  expect(normalize(rows[1], true).input.status).toBe("draft");
  const result = await migrate(rows, [], false);
  expect(result).toMatchObject({
    source: 21,
    validated: 21,
    issues: [],
    active: { true: 1, false: 0, absent: 20 },
    imported: 0,
  });
});
