import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { assistants } from '../db/schema';
import { DEFAULT_HOURS, DEFAULT_RULES, type AssistantConfig, type Tone } from '../engine/types';

export const assistantInput = z.object({
  name: z.string().trim().min(1).max(40),
  photoUrl: z
    .string()
    .trim()
    .max(360_000)
    .refine((v) => v === '' || /^https:\/\//.test(v) || /^data:image\/(png|jpeg|webp);base64,/.test(v))
    .default(''),
  tone: z.enum(['direta', 'calorosa', 'formal']),
  greeting: z.string().trim().max(500),
  afterHours: z.string().trim().max(500),
  hours: z.object({
    segSex: z.string().trim().max(40),
    sabado: z.string().trim().max(40),
    domingo: z.string().trim().max(40),
  }),
  rules: z.object({
    humanRequest: z.boolean(),
    complaint: z.boolean(),
    noAnswer: z.boolean(),
    valueAbove: z.boolean(),
    valueAboveReais: z.number().min(0).max(1_000_000),
    keywords: z.array(z.string().trim().min(1).max(40)).max(30),
  }),
  responsible: z.string().trim().max(60),
  notifyPanel: z.boolean(),
  notifyNumber: z.string().trim().max(30),
  neverPromisePrice: z.boolean(),
});

export type AssistantInput = z.infer<typeof assistantInput>;

export interface AssistantView extends AssistantConfig {
  photoUrl: string;
  notifyPanel: boolean;
  notifyNumber: string;
}

export async function loadAssistant(db: AppDb, businessId: string): Promise<AssistantView> {
  const row = await db.select().from(assistants).where(eq(assistants.businessId, businessId)).get();
  if (!row) throw new Error('assistente_inexistente');
  return {
    name: row.name,
    photoUrl: row.photoUrl ?? '',
    tone: row.tone as Tone,
    greeting: row.greeting,
    afterHours: row.afterHours,
    hours: JSON.parse(row.hoursJson),
    rules: JSON.parse(row.rulesJson),
    responsible: row.responsible,
    neverPromisePrice: row.neverPromisePrice,
    notifyPanel: row.notifyPanel,
    notifyNumber: row.notifyNumber,
  };
}

export async function createDefaultAssistant(
  db: AppDb,
  businessId: string,
  businessName: string,
  responsible: string,
): Promise<void> {
  await db.insert(assistants).values({
    businessId,
    name: 'Bia',
    tone: 'calorosa',
    greeting: `Oi! Aqui é a Bia, do ${businessName}. Pergunte por aqui sobre serviços e horários.`,
    afterHours: 'A loja está fechada agora. A mensagem ficou registrada e a resposta chega na abertura.',
    hoursJson: JSON.stringify(DEFAULT_HOURS),
    rulesJson: JSON.stringify(DEFAULT_RULES),
    responsible,
  });
}

export async function saveAssistant(db: AppDb, businessId: string, input: AssistantInput): Promise<void> {
  await db
    .update(assistants)
    .set({
      name: input.name,
      photoUrl: input.photoUrl,
      tone: input.tone,
      greeting: input.greeting,
      afterHours: input.afterHours,
      hoursJson: JSON.stringify(input.hours),
      rulesJson: JSON.stringify(input.rules),
      responsible: input.responsible,
      notifyPanel: input.notifyPanel,
      notifyNumber: input.notifyNumber,
      neverPromisePrice: input.neverPromisePrice,
    })
    .where(eq(assistants.businessId, businessId));
}
