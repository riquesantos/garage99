declare module 'web-push' {
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function sendNotification(
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    opts?: { TTL?: number; timeout?: number; vapidDetails?: { subject: string; publicKey: string; privateKey: string } },
  ): Promise<{ statusCode: number }>;
}
