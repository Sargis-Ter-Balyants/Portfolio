import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { siteContent } from "@/lib/public-data";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const site = await siteContent().catch(() => null);
  if (site?.profile.cv)
    return Response.redirect(
      new URL(`/api/media/${site.profile.cv}`, request.url),
      307,
    );
  const bytes = await readFile(join(process.cwd(), "public", "Resume.pdf"));
  return new Response(Uint8Array.from(bytes), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="Resume.pdf"',
    },
  });
}
