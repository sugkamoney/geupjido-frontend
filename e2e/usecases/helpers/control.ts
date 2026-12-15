import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { E2E_API_URL } from './backend-url';

// 백엔드 격리 E2E 제어 API(/__e2e/*, e2e 프로필 전용) helper.
// 계약: geupjido-backend docs/architecture/worldcup-e2e-control-api.md
// progress·pairs는 "현재 방문자" 기준이라 반드시 테스트 페이지와 같은 브라우저 컨텍스트(page.request)로 부른다.
// 쿠키는 host 기준이라 localhost:5173(앱)에서 받은 gjd_uid가 localhost:18080 호출에도 실린다.

type Requester = Page | APIRequestContext;
const req = (r: Requester) => ('request' in r ? r.request : r);

async function call<T>(
  r: Requester,
  method: 'post' | 'put',
  path: string,
  data?: unknown,
): Promise<T> {
  const res = await req(r)[method](`${E2E_API_URL}/__e2e${path}`, {
    ...(data === undefined ? {} : { data }),
  });
  expect(
    res.ok(),
    `${method.toUpperCase()} /__e2e${path} → ${res.status()} ${await res.text()}`,
  ).toBe(true);
  return res.json() as Promise<T>;
}

/** 게임·선택·건너뛰기·집계·발행·제어 시각·대진 난수 순서를 초기화한다. 고정 시드와 브라우저 쿠키는 유지된다. */
export const resetBackend = (r: Requester) =>
  call<{ now: string; fixtureZoneCount: number; fixtureComplexCount: number }>(
    r,
    'post',
    '/reset',
  );

/** 인스턴스 전체의 앱 시각을 정한다(오프셋 포함 ISO-8601). 초기값 2026-12-15T03:00:00Z. */
export const setClock = (r: Requester, now: string) =>
  call<{ now: string; koreaDate: string }>(r, 'put', '/clock', { now });

/** 현재 방문자의 오늘 일반 월드컵을 0~60판 진행한 상태로 만든다(모두 왼쪽 선택). 쿠키가 없으면 발급한다. */
export const setProgress = (page: Page, completedRounds: number) =>
  call<{
    visitorId: string;
    koreaDate: string;
    completedRounds: number;
    startedGames: number;
  }>(page, 'put', '/visitors/current/progress', { completedRounds });

/** 현재 게임 다음 판의 단지 쌍에 다른 방문자 표를 넣는다. 먼저 같은 쿠키로 게임이 있어야 한다. */
export const setPairVisitors = (
  page: Page,
  otherVisitorCount: number,
  leftChoiceCount: number,
) =>
  call<{
    roundNumber: number;
    leftComplexId: string;
    rightComplexId: string;
    otherVisitorCount: number;
    leftChoiceCount: number;
  }>(page, 'put', '/pairs/current/visitors', {
    otherVisitorCount,
    leftChoiceCount,
  });

export type Publication = {
  zoneId: string;
  state: 'COLLECTING' | 'PUBLISHED';
  tier: number | null;
  validVotes: number;
  participantCount: number;
  crossZoneVotes: number;
  nextScheduledAt: string | null;
};

/** 시드 권역 한 곳만 발행·수집 상태로 만든다(다른 권역 발행 상태는 지워진다). */
export const setPublication = (r: Requester, publication: Publication) =>
  call<Publication & { lastCompletedAt: string | null }>(
    r,
    'put',
    '/publication',
    publication,
  );
