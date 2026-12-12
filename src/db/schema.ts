import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const businesses = sqliteTable(
  'businesses',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    city: text('city').notNull().default(''),
    phone: text('phone').notNull().default(''),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
    onboardingDone: integer('onboarding_done', { mode: 'boolean' }).notNull().default(false),
    whatsappStatus: text('whatsapp_status').notNull().default('desconectado'),
    /** 'waha' (via n8n) ou 'meta' (Cloud API oficial, direto no Worker). */
    whatsappProvider: text('whatsapp_provider').notNull().default('waha'),
    /** Identificador (não secreto) do número na Cloud API; o token e o app secret ficam em secrets do Worker. */
    metaPhoneNumberId: text('meta_phone_number_id').notNull().default(''),
    planId: text('plan_id'),
    planStatus: text('plan_status').notNull().default('sem_plano'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('businesses_meta_phone_uq').on(t.metaPhoneNumberId).where(sql`${t.metaPhoneNumberId} <> ''`)],
);

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('users_email_uq').on(t.email)],
);

export const sessions = sqliteTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const loginAttempts = sqliteTable('login_attempts', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  windowStart: integer('window_start').notNull(),
});

export const passwordResets = sqliteTable('password_resets', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  expiresAt: integer('expires_at').notNull(),
  usedAt: integer('used_at'),
});

export const assistants = sqliteTable('assistants', {
  businessId: text('business_id')
    .primaryKey()
    .references(() => businesses.id),
  name: text('name').notNull().default('Bia'),
  photoUrl: text('photo_url').notNull().default(''),
  tone: text('tone').notNull().default('calorosa'),
  greeting: text('greeting').notNull().default(''),
  afterHours: text('after_hours').notNull().default(''),
  hoursJson: text('hours_json').notNull(),
  rulesJson: text('rules_json').notNull(),
  responsible: text('responsible').notNull().default(''),
  notifyPanel: integer('notify_panel', { mode: 'boolean' }).notNull().default(true),
  notifyNumber: text('notify_number').notNull().default(''),
  neverPromisePrice: integer('never_promise_price', { mode: 'boolean' }).notNull().default(true),
});

export const contacts = sqliteTable(
  'contacts',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    /** Endereço de resposta no provedor: chatId do WAHA (`…@c.us`/`…@lid`) ou BSUID da Meta. Vazio = usar o telefone. */
    waId: text('wa_id').notNull().default(''),
    pet: text('pet').notNull().default(''),
    /** Nome + pet sem acento e em minúsculas, para a busca da fila. */
    search: text('search').notNull().default(''),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('contacts_phone_uq').on(t.businessId, t.phone)],
);

export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id),
    contactId: text('contact_id')
      .notNull()
      .references(() => contacts.id),
    status: text('status').notNull(),
    assignee: text('assignee').notNull().default(''),
    sinetaReason: text('sineta_reason').notNull().default(''),
    summaryJson: text('summary_json'),
    isTest: integer('is_test', { mode: 'boolean' }).notNull().default(false),
    sinetaAt: integer('sineta_at'),
    lastInboundAt: integer('last_inbound_at'),
    lastMessageAt: integer('last_message_at').notNull(),
    createdAt: integer('created_at').notNull(),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [index('conversations_biz_idx').on(t.businessId, t.status, t.lastMessageAt)],
);

export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id),
    businessId: text('business_id').notNull(),
    author: text('author').notNull(),
    authorName: text('author_name').notNull().default(''),
    text: text('text').notNull(),
    sourceAnswerId: text('source_answer_id'),
    confidence: text('confidence'),
    rangSineta: integer('rang_sineta', { mode: 'boolean' }).notNull().default(false),
    attachment: text('attachment'),
    externalId: text('external_id'),
    delivery: text('delivery').notNull().default('na'),
    /** Id que o provedor deu à mensagem enviada; os webhooks de entrega chegam com ele. */
    providerMessageId: text('provider_message_id'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('messages_conv_idx').on(t.conversationId, t.createdAt),
    uniqueIndex('messages_external_uq').on(t.businessId, t.externalId),
    index('messages_provider_idx').on(t.businessId, t.providerMessageId),
  ],
);

export const answers = sqliteTable('answers', {
  id: text('id').primaryKey(),
  businessId: text('business_id')
    .notNull()
    .references(() => businesses.id),
  title: text('title').notNull(),
  theme: text('theme').notNull(),
  status: text('status').notNull(),
  keywordsJson: text('keywords_json').notNull().default('[]'),
  markdown: text('markdown').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const gaps = sqliteTable(
  'gaps',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id),
    question: text('question').notNull(),
    groupKey: text('group_key').notNull(),
    theme: text('theme').notNull().default(''),
    status: text('status').notNull().default('aberta'),
    answerId: text('answer_id'),
    createdAt: integer('created_at').notNull(),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [index('gaps_biz_idx').on(t.businessId, t.status)],
);

export const gapMentions = sqliteTable(
  'gap_mentions',
  {
    gapId: text('gap_id')
      .notNull()
      .references(() => gaps.id),
    messageId: text('message_id')
      .notNull()
      .references(() => messages.id),
    conversationId: text('conversation_id').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.gapId, t.messageId] })],
);

export const events = sqliteTable(
  'events',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id').notNull(),
    type: text('type').notNull(),
    conversationId: text('conversation_id'),
    actor: text('actor').notNull().default(''),
    refId: text('ref_id'),
    value: integer('value').notNull().default(0),
    at: integer('at').notNull(),
  },
  (t) => [index('events_biz_idx').on(t.businessId, t.type, t.at)],
);

export const templates = sqliteTable('templates', {
  id: text('id').primaryKey(),
  businessId: text('business_id')
    .notNull()
    .references(() => businesses.id),
  name: text('name').notNull(),
  body: text('body').notNull(),
  /** Nome do modelo aprovado na Meta (vazio = sem aprovação, só vale como texto livre). */
  metaName: text('meta_name').notNull().default(''),
  metaLanguage: text('meta_language').notNull().default('pt_BR'),
});

export const charges = sqliteTable('charges', {
  id: text('id').primaryKey(),
  businessId: text('business_id')
    .notNull()
    .references(() => businesses.id),
  planId: text('plan_id').notNull(),
  mode: text('mode').notNull(),
  installments: integer('installments').notNull().default(1),
  totalCents: integer('total_cents').notNull(),
  dueNowCents: integer('due_now_cents').notNull(),
  paidCents: integer('paid_cents').notNull().default(0),
  status: text('status').notNull(),
  preferenceId: text('preference_id'),
  checkoutUrl: text('checkout_url'),
  createdAt: integer('created_at').notNull(),
});

export const payments = sqliteTable(
  'payments',
  {
    id: text('id').primaryKey(),
    chargeId: text('charge_id')
      .notNull()
      .references(() => charges.id),
    providerPaymentId: text('provider_payment_id').notNull(),
    amountCents: integer('amount_cents').notNull(),
    status: text('status').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('payments_provider_uq').on(t.providerPaymentId)],
);
