import { expect, test } from "vitest";
import { invalidEnvironment, indexableSite } from "../../lib/environment";
import { assertWriteTarget } from "../../scripts/database-target";
import { reconcile } from "../../scripts/reconciliation";

const first = "200400000000000000000001";
const second = "200400000000000000000002";
const third = "200400000000000000000003";
const sample = {
  _id: first,
  name: "Archive project",
  link: "https://example.com/work/",
};

test("reports conflicting source records and preserves a changed destination", async () => {
  const report = await reconcile(
    [sample],
    [
      {
        ...sample,
        _id: second,
        name: "Renamed archive",
        link: "https://example.com/work#section",
      },
      {
        ...sample,
        _id: third,
        name: "Database only",
        link: "https://example.com/draft",
      },
    ],
    [
      {
        projectId: "known",
        legacyId: first,
        slug: "archive-project",
        title: "Owner edited",
        duration: "",
        category: "",
        technologies: [],
        links: [sample.link],
        mediaIssues: ["media:object-unavailable"],
      },
    ],
  );
  expect(report.candidateDraftIds).toEqual([third]);
  expect(report.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: first,
        issue: "destination-values-differ",
        fields: ["title"],
      }),
      expect.objectContaining({
        id: second,
        issue: "duplicate-or-conflicting-source",
      }),
      expect.objectContaining({ id: third, issue: "missing-destination" }),
      expect.objectContaining({
        id: "known",
        issue: "broken-destination-media",
      }),
    ]),
  );
});
test("guards remote writes and keeps hosted preview pages out of indexes", () => {
  expect(() =>
    assertWriteTarget("mongodb+srv://example.com/project", "project", false),
  ).toThrow();
  expect(
    assertWriteTarget("mongodb://127.0.0.1:27017/project", "project", false),
  ).toContain("127.0.0.1");
  expect(
    indexableSite({
      VERCEL_ENV: "preview",
      SITE_URL: "https://preview.example",
    }),
  ).toBe(false);
  expect(
    invalidEnvironment({
      VERCEL_ENV: "production",
      SITE_URL: "https://example.com/admin",
    }),
  ).toEqual(
    expect.arrayContaining([
      "SITE_URL",
      "MONGODB_URI",
      "ADMIN_GITHUB_ID",
      "MEDIA_DRIVER",
    ]),
  );
});
