import type { AppDb } from '../db/client';
import { events } from '../db/schema';
import { newId } from '../lib/crypto';

export type EventType =
  | 'conv_started'
  | 'sineta_rang'
  | 'assumed'
  | 'human_resolved'
  | 'returned_to_bot'
  | 'answer_used'
  | 'gap_created'
  | 'gap_resolved';

export interface EventInput {
  businessId: string;
  type: EventType;
  conversationId?: string;
  actor?: string;
  refId?: string;
  value?: number;
}

export async function recordEvent(db: AppDb, input: EventInput, at: number): Promise<void> {
  await db.insert(events).values({
    id: newId(),
    businessId: input.businessId,
    type: input.type,
    conversationId: input.conversationId ?? null,
    actor: input.actor ?? '',
    refId: input.refId ?? null,
    value: input.value ?? 0,
    at,
  });
}
