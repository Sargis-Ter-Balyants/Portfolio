import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { contactType } from "@/lib/content";
import { connect } from "@/lib/db";
import {
  allowRequest,
  duplicateKey,
  errorResponse,
  readBody,
  sameOrigin,
} from "@/lib/guard";
import { reportError } from "@/lib/log";
import { Contact, Settings } from "@/lib/models";

const accepted = () => NextResponse.json({ ok: true }, { status: 202 });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return errorResponse(403, "forbidden");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return errorResponse(415, "invalid");
  let body: unknown;
  try {
    body = JSON.parse((await readBody(request, 32_000)).toString("utf8"));
  } catch (error) {
    return errorResponse(error instanceof RangeError ? 413 : 400, "invalid");
  }
  const parsed = contactType.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "invalid",
        fields: Object.keys(parsed.error.flatten().fieldErrors),
      },
      { status: 422 },
    );
  }
  const { website, ...data } = parsed.data;
  if (website) return accepted();
  try {
    await connect();
    if (
      (
        await Settings.findOne({ singleton: "site" })
          .select("contactEnabled")
          .lean()
      )?.contactEnabled === false
    ) {
      return errorResponse(403, "disabled");
    }
    if (await Contact.exists({ requestId: data.requestId })) return accepted();
    if (!(await allowRequest(request, "contact", 5, 900)))
      return errorResponse(429, "rate_limited", { "Retry-After": "900" });
    const days = Number(process.env.CONTACT_RETENTION_DAYS || "180");
    const expiresAt = new Date(
      Date.now() +
        (Number.isInteger(days) && days >= 1 && days <= 3650 ? days : 180) *
          86_400_000,
    );
    const message = await Contact.create({ ...data, expiresAt });
    try {
      const {
        SMTP_HOST,
        SMTP_PORT,
        SMTP_USER,
        SMTP_PASSWORD,
        SMTP_FROM,
        CONTACT_RECIPIENT,
      } = process.env;
      if (SMTP_HOST && SMTP_FROM && CONTACT_RECIPIENT) {
        const port = Number(SMTP_PORT || "587");
        const transport = nodemailer.createTransport({
          host: SMTP_HOST,
          port,
          secure: port === 465,
          requireTLS: port !== 465,
          auth:
            SMTP_USER && SMTP_PASSWORD
              ? { user: SMTP_USER, pass: SMTP_PASSWORD }
              : undefined,
          connectionTimeout: 3500,
          greetingTimeout: 3500,
          socketTimeout: 5000,
          disableFileAccess: true,
          disableUrlAccess: true,
        });
        await transport.sendMail({
          from: SMTP_FROM,
          to: CONTACT_RECIPIENT,
          replyTo: data.email,
          subject: `Portfolio inquiry: ${data.subject}`,
          text: `${data.name} <${data.email}>\n\n${data.message}`,
        });
        await Contact.updateOne({ _id: message._id }, { mail: "sent" });
      } else {
        await Contact.updateOne({ _id: message._id }, { mail: "skipped" });
      }
    } catch (error) {
      reportError("contact_notification_failed", error);
      await Contact.updateOne({ _id: message._id }, { mail: "failed" }).catch(
        (failure: unknown) =>
          reportError("contact_notification_status_failed", failure),
      );
    }
    return accepted();
  } catch (error) {
    if (duplicateKey(error)) return accepted();
    reportError("contact_persist_failed", error);
    return errorResponse(503, "unavailable");
  }
}
