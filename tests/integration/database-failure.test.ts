import { randomUUID } from "node:crypto";
import { expect, test, vi } from "vitest";
import { POST } from "../../app/api/contact/route";

test("returns a redacted 503 when a valid contact submission cannot reach MongoDB", async () => {
  vi.stubEnv("SITE_URL", "http://localhost:3000");
  vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1:1/portfolio_unavailable");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await POST(
      new Request("http://localhost:3000/api/contact", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          name: "Test Visitor",
          email: "visitor@example.com",
          subject: "Service unavailable",
          message: "A realistic message for the database failure test.",
          requestId: randomUUID(),
        }),
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("contact_persist_failed"),
    );
    expect(log.mock.calls.flat().join(" ")).not.toMatch(
      /127\.0\.0\.1|visitor@example.com/,
    );
  } finally {
    log.mockRestore();
    vi.unstubAllEnvs();
  }
});
