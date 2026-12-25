import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * WhatsApp messages. Every message is stored (deduped by member + key).
 * If WhatsApp Business (Meta Cloud API) credentials are configured it is sent
 * automatically; otherwise it waits for the owner to send it with one tap.
 *
 * Business-initiated messages must use a Meta-approved template. Torq uses ONE
 * template with a single body variable {{1}} that carries the message text:
 *   WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEMPLATE (+ WHATSAPP_TEMPLATE_LANG, default "en")
 */
export const waConfigured = () =>
  Boolean(
    process.env.WHATSAPP_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID &&
    process.env.WHATSAPP_TEMPLATE,
  );

/** "+91 98765-43210" -> "919876543210" (10-digit numbers are assumed Indian). */
export function intlPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  return d.length === 10 ? `91${d}` : d;
}

export const waLink = (phone: string, text: string) =>
  `https://wa.me/${intlPhone(phone)}?text=${encodeURIComponent(text)}`;

type NewMessage = {
  gymId: string;
  memberId: string;
  phone: string;
  kind: string;
  key: string;
  body: string;
};

/** Store a message (once per member+key) and auto-send it if configured. */
export async function queueWhatsApp(m: NewMessage): Promise<void> {
  const { count } = await prisma.whatsAppMessage.createMany({
    data: [m],
    skipDuplicates: true,
  });
  if (!count || !waConfigured()) return;
  const row = await prisma.whatsAppMessage.findUnique({
    where: { memberId_key: { memberId: m.memberId, key: m.key } },
  });
  if (row) await sendViaApi(row.id, m.phone, m.body);
}

async function sendViaApi(id: string, phone: string, body: string) {
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: intlPhone(phone),
          type: "template",
          template: {
            name: process.env.WHATSAPP_TEMPLATE,
            language: { code: process.env.WHATSAPP_TEMPLATE_LANG ?? "en" },
            // Template variables can't contain newlines.
            components: [
              {
                type: "body",
                parameters: [
                  {
                    type: "text",
                    text: body.replace(/\s*\n+\s*/g, " · ").slice(0, 1000),
                  },
                ],
              },
            ],
          },
        }),
      },
    );
    if (!res.ok)
      throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    await prisma.whatsAppMessage.update({
      where: { id },
      data: { status: "SENT", sentAt: new Date(), error: null },
    });
  } catch (e) {
    await prisma.whatsAppMessage.update({
      where: { id },
      data: { status: "FAILED", error: String(e).slice(0, 300) },
    });
  }
}
