export function sanitizePush(body: unknown): { subscription: { endpoint: string; keys: { p256dh: string; auth: string } }; reminders: { id: string; at: string; title: string; body: string }[] } | null
export function isImageDataUrl(v: unknown): boolean
export function runDueReminders(env: unknown, now?: number): Promise<number>
declare const worker: { fetch: (request: Request, env: unknown) => Promise<Response> }
export default worker
