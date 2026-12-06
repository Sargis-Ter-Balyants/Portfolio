import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authConfigured,
  cookieOptions,
  flowCookie,
  randomToken,
  sessionCookie,
  sessionSeconds,
  sessionVersion,
  tokenHash,
} from "@/lib/auth";
import { transaction } from "@/lib/admin-service";
import { allowRequest, errorResponse, privateHeaders } from "@/lib/guard";
import { reportError } from "@/lib/log";
import { AdminSession, OAuthState } from "@/lib/models";
import { ownerAllowed } from "@/lib/owner";
import { origin } from "@/lib/seo";

const credential = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const tokenResponse = z.object({
  access_token: z.string().min(1).max(2048),
  token_type: z.string().toLowerCase().pipe(z.literal("bearer")),
});
const identityResponse = z.object({ id: z.number().int().positive() });

export async function GET(request: Request) {
  if (!authConfigured()) return errorResponse(503, "auth_unavailable");
  const base = origin();
  function redirectTo(path: string) {
    const response = NextResponse.redirect(`${base}${path}`, {
      status: 303,
      headers: privateHeaders,
    });
    response.cookies.set(flowCookie(), "", {
      ...cookieOptions(),
      maxAge: 0,
    });
    return response;
  }
  try {
    if (!(await allowRequest(request, "login-callback", 30, 600)))
      return errorResponse(429, "rate_limited", { "Retry-After": "600" });
    const query = new URL(request.url).searchParams;
    const code = query.get("code");
    const returnedState = credential.safeParse(query.get("state"));
    const [expected, verifier] = (
      (await cookies()).get(flowCookie())?.value ?? ""
    ).split(".");
    if (
      !code ||
      code.length > 512 ||
      !returnedState.success ||
      !credential.safeParse(expected).success ||
      !credential.safeParse(verifier).success ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(returnedState.data))
    ) {
      return redirectTo("/admin/login?error=oauth");
    }
    const state = await OAuthState.findOneAndDelete({
      _id: tokenHash(returnedState.data),
      expiresAt: { $gt: new Date() },
    });
    if (!state) return redirectTo("/admin/login?error=oauth");
    const response = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
        headers: { Accept: "application/json" },
        body: new URLSearchParams({
          client_id: process.env.GITHUB_ID!,
          client_secret: process.env.GITHUB_SECRET!,
          redirect_uri: `${base}/api/auth/github/callback`,
          code,
          code_verifier: verifier,
        }),
      },
    );
    if (!response.ok) return redirectTo("/admin/login?error=oauth");
    const authorization = tokenResponse.parse(await response.json());
    const user = await fetch("https://api.github.com/user", {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${authorization.access_token}`,
      },
    });
    if (!user.ok) return redirectTo("/admin/login?error=oauth");
    const owner = String(identityResponse.parse(await user.json()).id);
    if (!ownerAllowed("github", owner, process.env.ADMIN_GITHUB_ID))
      return redirectTo("/admin/login?error=denied");
    const token = randomToken();
    const old = (await cookies()).get(sessionCookie())?.value;
    await transaction(owner, "login", "session", async (session) => {
      if (old && credential.safeParse(old).success)
        await AdminSession.deleteOne({ _id: tokenHash(old) }, { session });
      await AdminSession.create(
        [
          {
            _id: tokenHash(token),
            owner,
            expiresAt: new Date(Date.now() + sessionSeconds * 1000),
            version: sessionVersion(),
          },
        ],
        { session },
      );
      return { target: "admin", value: null };
    });
    const result = redirectTo("/admin");
    result.cookies.set(sessionCookie(), token, {
      ...cookieOptions(),
      maxAge: sessionSeconds,
    });
    return result;
  } catch (error) {
    reportError("oauth_callback_failed", error);
    return redirectTo("/admin/login?error=oauth");
  }
}
