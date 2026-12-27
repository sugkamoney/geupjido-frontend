import type { Locator, Page } from '@playwright/test';

/**
 * 손가락 하나로 target에서 눌러 세로로 by만큼 끌고 뗀다(위가 음수).
 * Playwright에는 끄는 터치가 없어 CDP로 브라우저에 실제 터치를 넣는다(Chromium 전용).
 * 합성 PointerEvent와 달리 touch-action·스크롤·포인터 취소까지 휴대폰과 같은 길을 지난다.
 */
export async function drag(page: Page, target: Locator, by: number) {
  const area = await target.boundingBox();
  if (!area) throw new Error('끌 대상이 화면에 없습니다.');
  const x = area.x + area.width / 2;
  const from = area.y + area.height / 2;
  const session = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: y === undefined ? [] : [{ x, y }],
    });
  const steps = 8;
  await send('touchStart', from);
  for (let step = 1; step <= steps; step++)
    await send('touchMove', from + (by * step) / steps);
  await send('touchEnd');
  await session.detach();
}
