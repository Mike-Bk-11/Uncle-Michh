import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { sendMail } from "./mail";
import { effectiveUnlockDate } from "./locks";

/**
 * Idempotent: send a notice for any letter whose effective unlock is in the past
 * and which has no UnlockNotice yet.
 */
export async function runUnlockNotices(now: Date = new Date()) {
  const capsules = await prisma.capsule.findMany({
    include: {
      members: {
        where: { role: "CHILD" },
        include: { user: { select: { email: true } } },
      },
      letters: { include: { notices: true } },
    },
  });

  let sent = 0;
  for (const capsule of capsules) {
    const childEmail = capsule.members[0]?.user.email;
    if (!childEmail) continue;
    for (const letter of capsule.letters) {
      if (letter.notices.length > 0) continue;
      const eff = effectiveUnlockDate(letter, capsule);
      if (!eff || eff.getTime() > now.getTime()) continue;

      const link = `${env.APP_BASE_URL}/c/${capsule.slug}/letters/${letter.id}`;
      await sendMail({
        to: childEmail,
        subject: `A new letter is unlocked: ${letter.title}`,
        html: `<p>Hi ${escapeHtml(capsule.childName)},</p>
<p>A letter your uncle wrote for you is now unlocked:</p>
<p><strong>${escapeHtml(letter.title)}</strong></p>
<p><a href="${link}">Read it here</a></p>`,
        text: `Hi ${capsule.childName}, a letter is unlocked: ${letter.title}\n${link}`,
      });
      await prisma.unlockNotice.create({ data: { letterId: letter.id } });
      sent += 1;
    }
  }
  return { sent };
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
