import { createHash } from "node:crypto";
import { slugify } from "../lib/content";
import { migrationImage, normalize } from "./migration";

export type RawRecord = Record<string, unknown>;
type Source = ReturnType<typeof normalize>;
type Target = {
  projectId: string;
  legacyId?: string;
  slug: string;
  title: string;
  duration: string;
  category: string;
  technologies: string[];
  links: string[];
  mediaIssues: string[];
};
export type ReconciliationIssue = {
  source: "static" | "legacy-db" | "destination";
  id: string;
  issue: string;
  fields?: string[];
  matches?: string[];
};

export function linkKey(value?: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    url.hash = "";
    if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/$/, "");
    return url.href;
  } catch {
    return "";
  }
}

function sameSet(left: string[], right: string[]) {
  return (
    [...new Set(left)].sort().join("\n") ===
    [...new Set(right)].sort().join("\n")
  );
}
function sourceDifferences(left: Source, right: Source) {
  const changed = [];
  if (left.input.title.en !== right.input.title.en) changed.push("title");
  if (left.input.duration !== right.input.duration) changed.push("duration");
  if (slugify(left.category) !== slugify(right.category))
    changed.push("category");
  if (!sameSet(left.tech.map(slugify), right.tech.map(slugify)))
    changed.push("technologies");
  if (linkKey(left.input.links[0]?.url) !== linkKey(right.input.links[0]?.url))
    changed.push("link");
  if (left.previewImage !== right.previewImage) changed.push("media");
  if (
    left.active !== right.active &&
    String(left.active) !== String(right.active)
  )
    changed.push("active");
  return changed;
}
function targetDifferences(source: Source, target: Target) {
  const changed = [];
  if (source.input.title.en !== target.title) changed.push("title");
  if (source.input.slug !== target.slug) changed.push("slug");
  if (source.input.duration !== target.duration) changed.push("duration");
  if (slugify(source.category) !== target.category) changed.push("category");
  if (!sameSet(source.tech.map(slugify), target.technologies))
    changed.push("technologies");
  if (
    source.input.links.some(
      ({ url }) => !target.links.map(linkKey).includes(linkKey(url)),
    )
  )
    changed.push("link");
  return changed;
}
const sourceLink = (source: Source) => linkKey(source.input.links[0]?.url);

export async function reconcile(
  staticRows: RawRecord[],
  legacyRows?: RawRecord[],
  targetRows?: Target[],
) {
  const issues: ReconciliationIssue[] = [];
  const candidates: string[] = [];
  const matched = new Set<string>();
  const duplicateIds = new Set<string>();
  const all: {
    source: "static" | "legacy-db";
    row: Source;
    broken: boolean;
  }[] = [];
  for (const [source, records] of [
    ["static", staticRows],
    ["legacy-db", legacyRows ?? []],
  ] as const) {
    for (const [index, raw] of records.entries()) {
      let normalized: Source;
      try {
        normalized = normalize(raw, source === "legacy-db");
      } catch {
        issues.push({
          source,
          id: "row:" + (index + 1),
          issue: "invalid-record",
        });
        continue;
      }
      let broken = false;
      try {
        if (normalized.previewImage)
          await migrationImage(normalized.previewImage);
      } catch {
        broken = true;
        issues.push({
          source,
          id: normalized.legacyId,
          issue: "invalid-source-media",
        });
      }
      all.push({ source, row: normalized, broken });
    }
  }
  for (const [index, entry] of all.entries()) {
    const { row, source, broken } = entry;
    const id = row.legacyId;
    const link = sourceLink(row);
    const peers = all.filter(
      (candidate, other) =>
        candidate !== entry &&
        (candidate.row.legacyId === id ||
          (link && sourceLink(candidate.row) === link) ||
          candidate.row.input.slug === row.input.slug) &&
        (candidate.source === source ||
          (source === "legacy-db" && other < index)),
    );
    if (peers.length) {
      duplicateIds.add(id);
      issues.push({
        source,
        id,
        issue: "duplicate-or-conflicting-source",
        matches: peers.map((candidate) => candidate.row.legacyId),
        fields: [
          ...new Set(
            peers.flatMap((candidate) => sourceDifferences(row, candidate.row)),
          ),
        ].sort(),
      });
    }
    if (targetRows) {
      const destination = targetRows.filter(
        (target) =>
          target.legacyId === id ||
          target.slug === row.input.slug ||
          (link && target.links.some((url) => linkKey(url) === link)),
      );
      for (const target of destination) matched.add(target.projectId);
      if (!destination.length)
        issues.push({ source, id, issue: "missing-destination" });
      else if (destination.length > 1 || destination[0].legacyId !== id) {
        issues.push({
          source,
          id,
          issue: "destination-identity-conflict",
          matches: destination.map((item) => item.projectId),
        });
      } else {
        const fields = targetDifferences(row, destination[0]);
        if (fields.length)
          issues.push({
            source,
            id,
            issue: "destination-values-differ",
            fields,
          });
      }
      if (
        source === "legacy-db" &&
        !destination.length &&
        !peers.length &&
        !broken
      )
        candidates.push(id);
    }
  }
  for (const target of targetRows ?? []) {
    if (!matched.has(target.projectId))
      issues.push({
        source: "destination",
        id: target.projectId,
        issue: "destination-only",
      });
    if (target.mediaIssues.length)
      issues.push({
        source: "destination",
        id: target.projectId,
        issue: "broken-destination-media",
        fields: target.mediaIssues,
      });
  }
  const sourceRevision = createHash("sha256")
    .update(
      JSON.stringify(
        all.map(({ source, row }) => [
          source,
          row.legacyId,
          row.input,
          row.tech,
          row.category,
          row.active,
          row.previewImage
            ? createHash("sha256").update(row.previewImage).digest("hex")
            : "",
        ]),
      ),
    )
    .digest("hex");
  return {
    mode: "read-only",
    inputs: {
      static: staticRows.length,
      legacyDatabase: legacyRows?.length ?? null,
      destination: targetRows?.length ?? null,
    },
    sourceRevision,
    duplicateSourceIds: duplicateIds.size,
    candidateDraftIds: candidates.filter((id) => !duplicateIds.has(id)).sort(),
    issues,
  };
}

export type ReconciliationTarget = Target;
