import type { Page } from '@playwright/test';
import { setClock } from './control';

/**
 * 백엔드 제어 시각과 브라우저 시계를 같은 순간으로 맞춘다.
 * 백엔드 시각은 고정이고, 브라우저 시계는 그 순간부터 실제 속도로 흐른다.
 * 처음 부를 때 page.clock을 설치하므로 페이지를 열기 전에 한 번 부른다.
 */
export async function syncClock(
  page: Page,
  iso: string,
  { install = false } = {},
) {
  await setClock(page, iso);
  if (install) await page.clock.install({ time: new Date(iso) });
  else await page.clock.setSystemTime(new Date(iso));
}

/** 한국 시간 2026-12-15 23:59:00 — 자정까지 1분 여유를 둔다(브라우저 시계는 흐른다). */
export const BEFORE_MIDNIGHT = '2026-12-15T14:59:00Z';
/** 한국 시간 2026-12-16 00:00:01 (백엔드 제어 API 문서의 자정 뒤 예시 시각). */
export const AFTER_MIDNIGHT = '2026-12-15T15:00:01Z';
