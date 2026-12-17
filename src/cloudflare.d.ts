// 사용하는 서버 API만 선언해 Workers의 Element 타입이 브라우저 DOM과 충돌하지 않게 합니다.
declare module 'cloudflare:workers' {
  export const env: Cloudflare.Env
  export function waitUntil(promise: Promise<unknown>): void
}
