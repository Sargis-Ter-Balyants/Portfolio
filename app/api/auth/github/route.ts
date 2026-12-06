import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getWebFlowAuthorizationUrl } from "@octokit/oauth-methods";
import {
  authConfigured,
  cookieOptions,
  flowCookie,
  randomToken,
  tokenHash,
} from "@/lib/auth";
import { OAuthState } from "@/lib/models";
import {
  allowRequest,
  errorResponse,
  privateHeaders,
  sameOrigin,
} from "@/lib/guard";
import { reportError } from "@/lib/log";
import { origin } from "@/lib/seo";

export async function POST(request: Request) {
  if (!authConfigured()) return errorResponse(503, "auth_unavailable");
  if (!sameOrigin(request)) return errorResponse(403, "forbidden");
  try {
    if (!(await allowRequest(request, "login", 20, 600)))
      return errorResponse(429, "rate_limited", { "Retry-After": "600" });
    const state = randomToken();
    const verifier = randomToken();
    const { url } = getWebFlowAuthorizationUrl({
      clientType: "oauth-app",
      clientId: process.env.GITHUB_ID!,
      state,
      redirectUrl: `${origin()}/api/auth/github/callback`,
      scopes: [],
    });
    const authorization = new URL(url);
    authorization.searchParams.set("allow_signup", "false");
    authorization.searchParams.set(
      "code_challenge",
      createHash("sha256").update(verifier).digest("base64url"),
    );
    authorization.searchParams.set("code_challenge_method", "S256");
    await OAuthState.create({
      _id: tokenHash(state),
      expiresAt: new Date(Date.now() + 600_000),
    });
    const response = NextResponse.redirect(authorization, {
      status: 303,
      headers: privateHeaders,
    });
    response.cookies.set(flowCookie(), `${state}.${verifier}`, {
      ...cookieOptions(),
      maxAge: 600,
    });
    return response;
  } catch (error) {
    reportError("oauth_start_failed", error);
    return errorResponse(503, "auth_unavailable");
  }
}
