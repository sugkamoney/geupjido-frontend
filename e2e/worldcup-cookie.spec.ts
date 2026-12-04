import { connect } from 'node:tls';
import { expect, test } from '@playwright/test';
import { startWorldcupServer } from './helpers/worldcup-server';
test.use({ ignoreHTTPSErrors: true });
// Chromium can leave a preconnected TLS socket that never sends a request.
// Node does not treat it as idle, so a plain server.close() waits for it.
test('test server close does not wait for a TLS socket without requests', async () => {
  const server = await startWorldcupServer();
  const { port } = new URL(server.url);
  const socket = connect({
    host: '127.0.0.1',
    port: Number(port),
    rejectUnauthorized: false,
  });
  const ended = new Promise<void>((r) => socket.once('close', () => r()));
  await new Promise<void>((r, j) => {
    socket.once('secureConnect', () => r());
    socket.once('error', j);
  });
  await server.close();
  await ended;
  expect(socket.destroyed).toBe(true);
});
test('HTTPS cookie is HttpOnly, Secure and reused for voting and reload resume', async ({
  page,
  isMobile,
}) => {
  const server = await startWorldcupServer();
  try {
    await page.goto(server.url);
    const open = async () => {
      await page.getByRole('button', { name: '월드컵', exact: true }).click();
      if (!isMobile)
        await page
          .getByRole('button', { name: '월드컵 시작', exact: true })
          .click();
      const intro = page.getByRole('button', { name: '시작하기', exact: true });
      if (await intro.isVisible()) await intro.click();
      await expect(
        page.getByRole('button', { name: '왼쪽단지 선택', exact: true }),
      ).toBeEnabled();
    };
    await open();
    const cookies = await page.context().cookies(server.url);
    expect(cookies.find((c) => c.name === 'gjd_uid')).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    });
    expect(await page.evaluate(() => document.cookie)).not.toContain('gjd_uid');
    await page
      .getByRole('button', { name: '왼쪽단지 선택', exact: true })
      .click();
    await expect(page.getByText('오늘 일반 월드컵 1 / 60판')).toBeVisible();
    await page.reload();
    await open();
    await expect(page.getByText('아직 담긴 선택이 없어요')).toBeVisible();
    await page
      .getByRole('button', { name: '왼쪽단지 선택', exact: true })
      .click();
    await expect(page.getByText('오늘 일반 월드컵 2 / 60판')).toBeVisible();
    expect(server.stats().votes).toBe(2);
    expect(server.stats().cookieReads).toBeGreaterThan(0);
  } finally {
    await page.goto('about:blank');
    await server.close();
  }
});
