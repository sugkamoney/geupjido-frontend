import { expect, test } from '@playwright/test';
import { uc } from '../helpers/uc';
import { cards, openGeneral, skipAndAdvance } from '../helpers/worldcup';

test(
  'UC-WC-007 일반 한 게임 10판 중 4판은 같은 권역 단지끼리 붙는다',
  uc('UC-WC-007'),
  async ({ page, isMobile }) => {
    await openGeneral(page, isMobile);
    let same = 0;
    for (let round = 1; round <= 10; round++) {
      const zones = await cards(page)
        .locator('.worldcup-band strong')
        .allTextContents();
      expect(zones).toHaveLength(2);
      if (zones[0] === zones[1]) same++;
      if (round < 10) await skipAndAdvance(page);
    }
    expect(same).toBe(4);
  },
);
