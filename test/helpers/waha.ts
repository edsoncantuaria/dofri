import { createHmac } from 'node:crypto';

export const WAHA_KEY = 'chave-hmac-de-teste';

/** Header como o WAHA assina: HMAC-SHA512 (hex) do corpo cru. */
export const wahaSignature = (body: string, key = WAHA_KEY): string => createHmac('sha512', key).update(body).digest('hex');
