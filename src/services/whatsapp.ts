import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { businesses } from '../db/schema';
import type { Env } from '../env';
import { providerFor, type WhatsappProvider } from '../providers';
import type { Connection } from '../providers/types';

export interface WhatsappLink {
  provider: WhatsappProvider;
  conn: Connection;
}

/** Provedor escolhido pelo negócio + o que o envio precisa dele (secrets do Worker + número da Meta). */
export async function loadWhatsapp(db: AppDb, env: Env, businessId: string): Promise<WhatsappLink> {
  const row = await db.select().from(businesses).where(eq(businesses.id, businessId)).get();
  return { provider: providerFor(row?.whatsappProvider ?? 'waha'), conn: { env, phoneNumberId: row?.metaPhoneNumberId ?? '' } };
}
