import { connect } from 'node:tls';
import { expect, test } from '@playwright/test';
import { startWorldcupServer } from './helpers/worldcup-server';
import { kindOf, passIntroduction, worldcupUi } from './helpers/worldcup-ui';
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
    const ui = worldcupUi(page, kindOf(isMobile));
    const open = async () => {
      await page.getByRole('button', { name: '월드컵', exact: true }).click();
      if (!isMobile)
        await page
          .getByRole('button', { name: '월드컵 시작', exact: true })
          .click();
      await passIntroduction(page);
      await expect(ui.pick('왼쪽단지')).toBeEnabled();
    };
    await open();
    const cookies = await page.context().cookies(server.url);
    expect(cookies.find((c) => c.name === 'gjd_uid')).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    });
    expect(await page.evaluate(() => document.cookie)).not.toContain('gjd_uid');
    await ui.pick('왼쪽단지').click();
    await expect(ui.today(1)).toBeVisible();
    await page.reload();
    await open();
    await expect(isMobile ? ui.today(1) : ui.picks(0, 1)).toBeVisible();
    await ui.pick('왼쪽단지').click();
    await expect(ui.today(2)).toBeVisible();
    expect(server.stats().votes).toBe(2);
    expect(server.stats().cookieReads).toBeGreaterThan(0);
  } finally {
    await page.goto('about:blank');
    await server.close();
  }
});
