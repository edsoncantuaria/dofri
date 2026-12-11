import { and, eq, inArray } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { messages } from '../db/schema';
import type { DeliveryState, DeliveryUpdate } from '../providers/types';

/** De quais estados cada confirmação pode partir: os webhooks chegam fora de ordem e não regridem. */
const FROM: Record<DeliveryState, string[]> = {
  enviada: ['falhou', 'nao_configurado', 'na'],
  entregue: ['enviada', 'falhou', 'na'],
  lida: ['enviada', 'entregue', 'falhou', 'na'],
  falhou: ['enviada', 'na'],
};

export async function applyDelivery(db: AppDb, businessId: string, update: DeliveryUpdate): Promise<void> {
  await db
    .update(messages)
    .set({ delivery: update.state })
    .where(
      and(
        eq(messages.businessId, businessId),
        eq(messages.providerMessageId, update.providerMessageId),
        inArray(messages.delivery, FROM[update.state]),
      ),
    );
}
