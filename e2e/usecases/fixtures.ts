import { test as base } from '@playwright/test';
import { resetBackend } from './helpers/control';

// 모든 유즈케이스 테스트는 이 test를 쓴다. 테스트마다 시작 전에 격리 백엔드를 초기화해
// 같은 빈 상태·같은 대진 난수 순서에서 돌게 한다(테스트 사이 순서 의존 없음).
export const test = base.extend<{ cleanBackend: void }>({
  cleanBackend: [
    async ({ playwright }, use) => {
      const api = await playwright.request.newContext();
      await resetBackend(api);
      await api.dispose();
      await use();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
export type { Page } from '@playwright/test';
