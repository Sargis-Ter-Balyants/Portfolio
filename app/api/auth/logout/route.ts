import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  adminIdentity,
  cookieOptions,
  sessionCookie,
  tokenHash,
} from "@/lib/auth";
import { transaction } from "@/lib/admin-service";
import { errorResponse, privateHeaders, sameOrigin } from "@/lib/guard";
import { reportError } from "@/lib/log";
import { AdminSession } from "@/lib/models";
import { origin } from "@/lib/seo";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return errorResponse(403, "forbidden");
  const token = (await cookies()).get(sessionCookie())?.value;
  try {
    const owner = token ? await adminIdentity(true) : null;
    if (token && owner)
      await transaction(owner, "logout", "session", async (session) => {
        await AdminSession.deleteOne({ _id: tokenHash(token) }, { session });
        return { target: "admin", value: null };
      });
  } catch (error) {
    reportError("session_revoke_failed", error);
    return errorResponse(503, "unavailable");
  }
  const response = NextResponse.redirect(
    new URL("/admin/login", origin() || request.url),
    { status: 303, headers: privateHeaders },
  );
  response.cookies.set(sessionCookie(), "", { ...cookieOptions(), maxAge: 0 });
  return response;
}
