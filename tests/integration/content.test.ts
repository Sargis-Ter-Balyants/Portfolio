import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import sharp from "sharp";
import { afterAll, beforeAll, expect, test } from "vitest";
import { POST as submitContact } from "../../app/api/contact/route";
import { POST as upload } from "../../app/api/admin/media/route";
import { retireAsset, uploadAsset } from "../../lib/admin-media";
import { operate, storeEditor } from "../../lib/admin-service";
import { emptyProject, filtersType } from "../../lib/content";
import { connect } from "../../lib/db";
import { getMedia, prepareMedia } from "../../lib/media";
import {
  Audit,
  Contact,
  initIndexes,
  Media,
  MediaCleanup,
  Project,
} from "../../lib/models";
import {
  catalog,
  featuredProjects,
  publicProject,
} from "../../lib/public-data";
import { migrate, readExport } from "../../scripts/migration";

let mongo: MongoMemoryReplSet;
let media: string;
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: "7.0.31" },
  });
  media = await mkdtemp(join(tmpdir(), "portfolio-test-media-"));
  process.env.MONGODB_URI = mongo.getUri("portfolio_integration");
  process.env.MEDIA_DRIVER = "local";
  process.env.MEDIA_LOCAL_DIRECTORY = media;
  process.env.SITE_URL = "http://localhost:3000";
  await connect();
  await initIndexes();
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
  if (media) await rm(media, { recursive: true, force: true });
});

test("queries isolate drafts, publish, duplicate, unpublish and archive", async () => {
  expect((await catalog("en", filtersType.parse({}))).total).toBe(0);
  const data = {
    ...emptyProject(),
    title: { en: "Integration Case", am: "" },
    slug: "integration-case",
    featured: true,
  };
  const id = await storeEditor("123", "projects", "", data);
  expect(await publicProject(data.slug)).toBeNull();
  await expect(operate("123", "projects", id, "publish")).rejects.toThrow(
    "Before publishing",
  );
  const original = await Project.findById(id).orFail().lean();
  const bilingual = {
    ...data,
    title: { ...data.title, am: "Օրինակ" },
    summary: { en: "Fixture summary.", am: "Փորձնական ամփոփում։" },
  };
  await storeEditor(
    "123",
    "projects",
    id,
    bilingual,
    original.revision ?? 0,
    true,
  );
  await expect(
    storeEditor("123", "projects", id, data, original.revision ?? 0, true),
  ).rejects.toThrow("changed after");
  await operate("123", "projects", id, "publish");
  expect(
    (await catalog("am", filtersType.parse({ q: "Integration" }))).total,
  ).toBe(1);
  expect((await featuredProjects("en"))[0].title).toBe("Integration Case");
  const duplicate = await operate("123", "projects", id, "duplicate");
  expect((await Project.findById(duplicate))?.status).toBe("draft");
  await operate("123", "projects", id, "unpublish");
  expect((await catalog("en", filtersType.parse({}))).total).toBe(0);
  await operate("123", "projects", id, "archive");
  expect((await Project.findById(id))?.status).toBe("archived");
  expect(await Audit.countDocuments({ target: id })).toBe(5);
});
test("uploads and replaces signed images, protects selected media, and checks unauthorized POST", async () => {
  expect(
    (
      await upload(
        new Request("http://localhost:3000/api/admin/media", {
          method: "POST",
        }),
      )
    ).status,
  ).toBe(401);
  const image = await sharp({
    create: { width: 22, height: 18, channels: 3, background: "#369" },
  })
    .png()
    .toBuffer();
  const meta = {
    label: "Original",
    alt: { en: "Test alternative text", am: "" },
    replace: "",
  };
  const id = await uploadAsset("123", image, "cover.png", "image/png", meta);
  const asset = await Media.findById(id).orFail().lean();
  expect((await getMedia(asset.key)).length).toBeGreaterThan(0);
  expect(
    await uploadAsset("123", image, "cover.png", "image/png", {
      ...meta,
      replace: id,
      label: "Replacement",
    }),
  ).toBe(id);
  const project = await storeEditor("123", "projects", "", {
    ...emptyProject(),
    slug: "with-media",
    title: { en: "With media", am: "" },
    cover: id,
  });
  await expect(retireAsset("123", id)).rejects.toThrow("Remove the asset");
  await operate("123", "projects", project, "delete");
  await retireAsset("123", id);
  expect(await Media.findById(id)).toBeNull();
});
test("stores idempotent contact submissions even when SMTP fails", async () => {
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = "1";
  process.env.SMTP_FROM = "sender@example.com";
  process.env.CONTACT_RECIPIENT = "recipient@example.com";
  const body = {
    name: "Ada Example",
    email: "ada@example.com",
    subject: "Project inquiry",
    message: "This is a valid test message.",
    requestId: randomUUID(),
  };
  const request = (origin: string, data: unknown = body) =>
    new Request("http://localhost:3000/api/contact", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  expect((await submitContact(request("https://example.com"))).status).toBe(
    403,
  );
  expect(
    (
      await submitContact(
        request("http://localhost:3000", { ...body, email: "bad" }),
      )
    ).status,
  ).toBe(422);
  expect((await submitContact(request("http://localhost:3000"))).status).toBe(
    202,
  );
  expect((await submitContact(request("http://localhost:3000"))).status).toBe(
    202,
  );
  expect(await Contact.countDocuments({ requestId: body.requestId })).toBe(1);
  expect((await Contact.findOne({ requestId: body.requestId }))?.mail).toBe(
    "failed",
  );
});

test("reports a storage outage without publishing an incomplete upload", async () => {
  const image = await sharp({
    create: { width: 16, height: 16, channels: 3, background: "#223344" },
  })
    .png()
    .toBuffer();
  const blocked = join(media, "blocked");
  await writeFile(blocked, "fixture");
  process.env.MEDIA_LOCAL_DIRECTORY = blocked;
  try {
    await expect(
      uploadAsset("123", image, "fixture.png", "image/png", {
        label: "Storage outage fixture",
        alt: { en: "Fixture", am: "" },
        replace: "",
      }),
    ).rejects.toThrow();
    expect(await Media.findOne({ label: "Storage outage fixture" })).toBeNull();
    expect(await MediaCleanup.countDocuments()).toBeGreaterThan(0);
  } finally {
    process.env.MEDIA_LOCAL_DIRECTORY = media;
  }
});
test("migrates every export record and verifies repeatability without overwriting owner edits", async () => {
  const rows = await readExport();
  const first = await migrate(rows, [], true);
  expect(first).toMatchObject({
    imported: 21,
    assets: 21,
    conflicts: 0,
    issues: [],
  });
  const brandedProjects = await Project.find({
    "links.url": /^https:\/\/[a-z]+\.allmighties\.com\/$/,
  })
    .select("title links cover")
    .lean();
  const expectedPreviews = {
    "Pathfinding Visualization": ["pathfinding", "pathfinding-playground.webp"],
    "Sorting Visualization": ["sort", "visual-sort.webp"],
    "Drawing App": ["canvas", "canvas-studio.webp"],
    "Space Chill": ["space", "asterism-studio.webp"],
    Lightnings: ["lightnings", "lightnings-energy-orb.webp"],
    "Mari Kotvik's Adventure": ["kotvik", "mari-kotviks-adventures.webp"],
    "Arcade Machine": ["arcade", "fathom-circuit.webp"],
  };
  expect(brandedProjects).toHaveLength(Object.keys(expectedPreviews).length);
  for (const [title, [host, filename]] of Object.entries(expectedPreviews)) {
    const project = brandedProjects.find(
      (project) => project.title.en === title,
    );
    expect(project?.links[0]?.url).toBe(`https://${host}.allmighties.com/`);
    const cover = await Media.findById(project?.cover).orFail().lean();
    const source = await readFile(
      new URL(`../../assets/Projects Preview/${filename}`, import.meta.url),
    );
    const expected = await prepareMedia(source, filename, "image/webp");
    expect((await getMedia(cover.key)).equals(expected.bytes), title).toBe(
      true,
    );
  }
  await Project.updateOne(
    { slug: "hi-find" },
    { $set: { "title.en": "Owner edited this" } },
  );
  const second = await migrate(rows, [], true);
  expect(second).toMatchObject({
    imported: 0,
    existing: 21,
    conflicts: 0,
    issues: [],
  });
  expect((await Project.findOne({ slug: "hi-find" }))?.title.en).toBe(
    "Owner edited this",
  );
  expect(
    await Project.countDocuments({
      legacyId: { $exists: true },
      status: "published",
    }),
  ).toBe(21);
});
