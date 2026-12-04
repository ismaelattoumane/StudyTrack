export function b64urlEncode(bytes: Uint8Array): string
export function b64urlDecode(str: string): Uint8Array
export function encryptPayload(
  subscription: { keys: { p256dh: string; auth: string } },
  payload: string,
  options?: { keyPair?: CryptoKeyPair; salt?: Uint8Array }
): Promise<Uint8Array>
export function vapidAuthorization(endpoint: string, env: { VAPID_PUBLIC: string; VAPID_PRIVATE: string; VAPID_SUBJECT?: string }, nowSeconds?: number): Promise<string>
export function sendPush(
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  message: unknown,
  env: { VAPID_PUBLIC: string; VAPID_PRIVATE: string; VAPID_SUBJECT?: string }
): Promise<{ ok: boolean; gone: boolean; status: number }>
