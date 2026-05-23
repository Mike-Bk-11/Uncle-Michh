import nodemailer from "nodemailer";
import { env } from "@/lib/env";

let cached: nodemailer.Transporter | null = null;

export function mailer() {
  if (cached) return cached;
  if (!env.SMTP_HOST || !env.SMTP_PORT) {
    throw new Error("SMTP not configured");
  }
  cached = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth:
      env.SMTP_USER && env.SMTP_PASS
        ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
        : undefined,
  });
  return cached;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}) {
  const from = env.SMTP_FROM ?? "no-reply@example.com";
  return mailer().sendMail({ from, ...opts });
}
