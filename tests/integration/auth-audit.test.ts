import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { POST as start } from "../../app/api/auth/github/route";
import { GET as callback } from "../../app/api/auth/github/callback/route";
import { POST as logout } from "../../app/api/auth/logout/route";
import {
  saveEditor,
  runOperation,
  runBulkProjects,
} from "../../app/admin/actions";
import { adminIdentity, tokenHash } from "../../lib/auth";
import { connect } from "../../lib/db";
import { allowRequest } from "../../lib/guard";
import {
  AdminSession,
  Audit,
  OAuthState,
  Project,
  initIndexes,
} from "../../lib/models";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => ({ value: jar.get(name) }) }),
}));
const base = "https://portfolio.example";
let mongo: MongoMemoryReplSet;
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: "7.0.31" },
  });
  Object.assign(process.env, {
    SITE_URL: base,
    GITHUB_ID: "fixture",
    GITHUB_SECRET: "fixture",
    ADMIN_GITHUB_ID: "123",
    ADMIN_SESSION_VERSION: "audit-tests",
    MONGODB_URI: mongo.getUri("portfolio_auth_audit"),
  });
  await connect();
  await initIndexes();
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

async function begin() {
  const response = await start(
    new Request(base + "/api/auth/github", {
      method: "POST",
      headers: { origin: base },
    }),
  );
  expect(response.status).toBe(303);
  const cookie = response.headers.get("set-cookie")!;
  expect(cookie).toMatch(
    /__Host-portfolio-oauth=.+Path=\/.*Secure.*HttpOnly.*SameSite=lax/i,
  );
  const value = response.cookies.get("__Host-portfolio-oauth")!.value;
  jar.set("__Host-portfolio-oauth", value);
  const state = new URL(response.headers.get("location")!).searchParams.get(
    "state",
  )!;
  expect(await OAuthState.exists({ _id: tokenHash(state) })).toBeTruthy();
  return base + "/api/auth/github/callback?code=test-code&state=" + state;
}

test("issues one secure session for the verified numeric owner and revokes it on logout", async () => {
  const url = await begin();
  const provider = vi.spyOn(globalThis, "fetch");
  try {
    provider
      .mockResolvedValueOnce(
        Response.json({ access_token: "fixture-token", token_type: "bearer" }),
      )
      .mockResolvedValueOnce(
        Response.json({ id: 123, login: "renamed-account" }),
      );
    const response = await callback(new Request(url));
    expect(response.headers.get("location")).toBe(base + "/admin");
    const token = response.cookies.get("__Host-portfolio-admin")!;
    expect(token).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    const record = await AdminSession.findById(tokenHash(token.value))
      .orFail()
      .lean();
    expect(record.owner).toBe("123");
    expect(record._id).not.toBe(token.value);
    expect(await Audit.countDocuments({ action: "login" })).toBe(1);
    const exchange = provider.mock.calls[0][1]?.body as URLSearchParams;
    expect(exchange.get("code_verifier")).toBe(
      jar.get("__Host-portfolio-oauth")?.split(".")[1],
    );
    expect(
      (await callback(new Request(url))).headers.get("location"),
    ).toContain("error=oauth");
    expect(provider).toHaveBeenCalledTimes(2);
    jar.set("__Host-portfolio-admin", token.value);
    expect(await adminIdentity()).toBe("123");
    expect(
      (
        await logout(
          new Request(base + "/api/auth/logout", {
            method: "POST",
            headers: { origin: "https://foreign.example" },
          }),
        )
      ).status,
    ).toBe(403);
    expect(await adminIdentity()).toBe("123");
    const failedRead = vi
      .spyOn(AdminSession, "findOne")
      .mockImplementationOnce(() => {
        throw new Error("Unavailable");
      });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const failedLogout = await logout(
        new Request(base + "/api/auth/logout", {
          method: "POST",
          headers: { origin: base },
        }),
      );
      expect(failedLogout.status).toBe(503);
      expect(failedLogout.headers.get("set-cookie")).toBeNull();
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining("session_revoke_failed"),
      );
    } finally {
      failedRead.mockRestore();
      log.mockRestore();
    }
    expect(
      (
        await logout(
          new Request(base + "/api/auth/logout", {
            method: "POST",
            headers: { origin: base },
          }),
        )
      ).status,
    ).toBe(303);
    expect(await adminIdentity()).toBeNull();
  } finally {
    provider.mockRestore();
    jar.clear();
  }
});
test("denies the wrong owner and mismatched state without issuing sessions", async () => {
  const url = await begin();
  const provider = vi.spyOn(globalThis, "fetch");
  try {
    expect(
      (
        await callback(new Request(url.replace(/state=.*/, "state=invalid")))
      ).headers.get("location"),
    ).toContain("error=oauth");
    expect(provider).not.toHaveBeenCalled();
    provider
      .mockResolvedValueOnce(
        Response.json({ access_token: "fixture-token", token_type: "Bearer" }),
      )
      .mockResolvedValueOnce(Response.json({ id: 456, login: "lookalike" }));
    const denied = await callback(new Request(url));
    expect(denied.headers.get("location")).toContain("error=denied");
    expect(denied.cookies.get("__Host-portfolio-admin")).toBeUndefined();
    expect(await AdminSession.countDocuments()).toBe(0);
  } finally {
    provider.mockRestore();
    jar.clear();
  }
});

test("anonymous direct save, archive and bulk actions stop before mutation", async () => {
  const form = new FormData();
  form.set("confirmed", "yes");
  await expect(saveEditor("projects", "", 0, {}, form)).rejects.toMatchObject({
    digest: expect.stringContaining("NEXT_REDIRECT"),
  });
  await expect(
    runOperation("projects", "594f8c000000000000000001", "archive", {}, form),
  ).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_REDIRECT") });
  await expect(runBulkProjects({}, form)).rejects.toMatchObject({
    digest: expect.stringContaining("NEXT_REDIRECT"),
  });
  expect(await Project.countDocuments()).toBe(0);
});

test("uses the shared MongoDB rate bucket across requests", async () => {
  const request = () =>
    new Request(base + "/api/auth/github", { method: "POST" });
  const outcome = await Promise.all(
    Array.from({ length: 4 }, () =>
      allowRequest(request(), "audit-rate-check", 2, 3600),
    ),
  );
  expect(outcome.filter(Boolean)).toHaveLength(2);
});
