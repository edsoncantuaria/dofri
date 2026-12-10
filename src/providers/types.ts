import type { Env } from '../env';

export type ProviderId = 'waha' | 'meta';
export type Delivery = 'enviada' | 'falhou' | 'nao_configurado';

/** Mensagem de cliente já normalizada, igual para qualquer provedor. */
export interface InboundMessage {
  /** Identidade estável do cliente (dígitos internacionais; BSUID quando a Meta não manda o telefone). */
  phone: string;
  /** Endereço de resposta no provedor (chatId do WAHA, BSUID da Meta); vazio = usar o telefone. */
  waId: string;
  name: string;
  text: string;
  externalId: string;
  /** Quando o cliente enviou (ms); é daí que conta a janela de 24h, não da chegada do webhook. */
  sentAt?: number;
  /** Meta: número que recebeu a mensagem (roteia para o negócio). */
  phoneNumberId?: string;
}

/** Para quem enviar: o que ficou guardado no contato. */
export interface Recipient {
  phone: string;
  waId: string;
}

/** Dados da conexão do negócio que o envio precisa além dos secrets do Worker. */
export interface Connection {
  env: Env;
  phoneNumberId: string;
}

export interface TemplateSend {
  name: string;
  language: string;
  /** Variáveis do corpo do modelo, na ordem ({{1}}, {{2}}…). */
  params: string[];
}

/** Timestamp em segundos (WAHA e Meta) → ms; ausente ou inválido fica `undefined`. */
export const sentAtMs = (seconds: number | string | undefined): number | undefined => Number(seconds) * 1000 || undefined;

export interface RawRequest {
  body: string;
  header: (name: string) => string | undefined;
}

export interface WhatsappProvider {
  id: ProviderId;
  capabilities: {
    /** Dá para enviar um modelo aprovado pelo provedor (type template). */
    suportaTemplate: boolean;
    /** A janela de 24h é regra da própria plataforma (e não só da Sineta). */
    janela24h: boolean;
  };
  /** Os secrets/variáveis que o envio e a entrada exigem estão presentes neste ambiente? */
  isConfigured(conn: Connection): boolean;
  /** Autentica a requisição de entrada (corpo cru + headers). */
  verify(env: Env, req: RawRequest): Promise<boolean>;
  /** Extrai só as mensagens de texto de clientes; o resto (status, eventos próprios) é ignorado. */
  parseInbound(payload: unknown): InboundMessage[];
  sendText(conn: Connection, to: Recipient, text: string): Promise<Delivery>;
  sendTemplate?(conn: Connection, to: Recipient, template: TemplateSend): Promise<Delivery>;
}
