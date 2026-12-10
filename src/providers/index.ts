import { meta } from './meta';
import type { ProviderId, WhatsappProvider } from './types';
import { waha } from './waha';

export const PROVIDERS: Record<ProviderId, WhatsappProvider> = { waha, meta };

export const isProviderId = (value: string): value is ProviderId => value === 'waha' || value === 'meta';

/** Provedor gravado no negócio; valor desconhecido cai no WAHA (padrão da migration). */
export const providerFor = (id: string): WhatsappProvider => (isProviderId(id) ? PROVIDERS[id] : waha);

export type { ProviderId, WhatsappProvider } from './types';
