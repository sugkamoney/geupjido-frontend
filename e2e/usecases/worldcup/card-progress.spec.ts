import { expect, test, type Page } from '../fixtures';
import { setProgress } from '../helpers/control';
import { uc } from '../helpers/uc';
import {
  cards,
  dayCount,
  expectCounts,
  isCompact,
  isScreen,
  kind,
  openGeneralSettled,
  openGeneralWithGame,
  pick,
  picked,
  play,
  railGoal,
  skipAndAdvance,
  tiers,
  type CardRecord,
} from '../helpers/worldcup';

// 카드의 표시 항목과 오늘 진행. 새 창(1101px 이상), 모바일, 768~1100px의 기존 화면은 항목·문구가 다르다.

const households = (card: CardRecord) =>
  card.households.toLocaleString('ko-KR');

async function expectWindowCard(page: Page, index: 0 | 1, card: CardRecord) {
  const view = cards(page).nth(index);
  const sale = card.representativeSale;
  await expect(view.locator('.wcw-zone')).toHaveText(
    `${card.zoneName} ${card.cityName}`,
  );
  await expect(view.locator('.wcw-name')).toHaveText(card.name);
  await expect(view.locator('.wcw-price')).toHaveText(
    `최근 거래${(sale.priceTenThousandWon / 10_000).toFixed(1)}억`,
  );
  await expect(view.locator('.wcw-facts > span')).toHaveText([
    `준공${card.approvalYear}년`,
    `세대수${households(card)}`,
    `면적${Math.round(sale.exclusiveAreaSquareMeters)}m²`,
  ]);
  // 계약일은 새 창에 두지 않는다.
  await expect(view).not.toContainText(sale.contractDate);
}

async function expectScreenCard(page: Page, index: 0 | 1, card: CardRecord) {
  const view = cards(page).nth(index);
  const sale = card.representativeSale;
  await expect(view.locator('.wcm-zone')).toHaveText(
    `${card.zoneName} ${card.cityName}`,
  );
  await expect(view.locator('.wcm-name')).toHaveText(card.name);
  await expect(view.locator('.wcm-price')).toHaveText(
    `최근 거래${(sale.priceTenThousandWon / 10_000).toFixed(1)}억`,
  );
  await expect(view.locator('.wcm-facts')).toHaveText(
    `${card.approvalYear}년 · ${households(card)}세대 · ${Math.round(sale.exclusiveAreaSquareMeters)}m²`,
  );
  // 계약일은 모바일에도 두지 않는다.
  await expect(view).not.toContainText(sale.contractDate);
}

async function expectCompactCard(page: Page, index: 0 | 1, card: CardRecord) {
  const view = cards(page).nth(index);
  const sale = card.representativeSale;
  for (const text of [
    card.name,
    card.cityName,
    card.zoneName,
    `${card.approvalYear}년`,
    `${households(card)}세대`,
    `${sale.exclusiveAreaSquareMeters}m²`,
    `대표 거래 ${(sale.priceTenThousandWon / 10_000).toFixed(2)}억`,
    `계약일 ${sale.contractDate}`,
  ])
    await expect(view).toContainText(text);
}

test(
  'UC-WC-009 대진 카드에 단지 정보와 거래를 보이고 급지는 고른 뒤 공개한다',
  uc('UC-WC-009'),
  async ({ page, isMobile }) => {
    await page.clock.install();
    const game = await openGeneralWithGame(page, isMobile);
    const { left, right } = game.matchups[0];
    const expectCard = {
      window: expectWindowCard,
      screen: expectScreenCard,
      compact: expectCompactCard,
    }[kind(page)];
    await expectCard(page, 0, left);
    await expectCard(page, 1, right);
    await expect(tiers(page)).toHaveCount(0);
    // 고른 결과가 사라지기 전에 보려고 시계를 멈춘다.
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1_000);
    await pick(page, 0);
    await expect(picked(page)).toHaveCount(1);
    await expect(tiers(page)).toHaveText(
      isCompact(page)
        ? [left, right].map((card) => card.zoneTier.toFixed(1))
        : // 초기 급지가 없는 단지는 숫자를 보이지 않는다(현재 급지로 대신하지 않는다).
          [left, right].flatMap(({ initialTier }) =>
            initialTier === null ? [] : `초기 급지${initialTier.toFixed(1)}`,
          ),
    );
  },
);

/** 새 창은 다음 결과까지, 모바일은 오늘 판 수, 기존 화면은 오늘 판 수와 다음 목표까지 남은 판을 보인다. */
async function expectProgress(
  page: Page,
  { goal, today, left }: { goal: string[]; today: number; left: string },
) {
  if (isCompact(page)) {
    const daily = page.getByLabel('오늘 일반 월드컵 진행');
    await expect(daily).toContainText(`오늘 일반 월드컵 ${today} / 60판`);
    await expect(daily).toContainText(left);
  } else if (isScreen(page))
    await expect(dayCount(page)).toHaveText(`${today} / 60판`);
  else
    for (const text of goal)
      await expect(
        railGoal(page).getByText(text, { exact: true }),
      ).toBeVisible();
}

test(
  'UC-WC-010 오늘 일반 월드컵 진행은 고른 판과 넘긴 판을 함께 센다',
  uc('UC-WC-010'),
  async ({ page, isMobile }) => {
    await openGeneralWithGame(page, isMobile);
    await pick(page, 0);
    await expect(picked(page)).toHaveCount(0);
    await skipAndAdvance(page);
    await expectCounts(page, { picks: 1, set: 2 });
    await expectProgress(page, {
      goal: ['30판 결과까지', '2 / 30'],
      today: 2,
      left: '30판까지 28판 남았어요.',
    });
    await expect(play(page)).not.toContainText('리포트');
  },
);

for (const { done, ...expected } of [
  {
    done: 29,
    goal: ['30판 결과까지', '29 / 30'],
    left: '30판까지 1판 남았어요.',
  },
  {
    done: 30,
    goal: ['60판 결과까지', '0 / 30'],
    left: '60판까지 30판 남았어요.',
  },
  {
    done: 59,
    goal: ['60판 결과까지', '29 / 30'],
    left: '60판까지 1판 남았어요.',
  },
  {
    done: 60,
    goal: ['60판 결과까지', '30 / 30'],
    left: '오늘 목표를 모두 채웠어요.',
  },
])
  test(
    `UC-WC-010-E1 오늘 ${done}판이면 다음 결과까지의 숫자가 맞다`,
    uc('UC-WC-010-E1'),
    async ({ page, isMobile }) => {
      await page.goto('/');
      await setProgress(page, done);
      await openGeneralSettled(page, isMobile);
      await expectProgress(page, { ...expected, today: done });
    },
  );
