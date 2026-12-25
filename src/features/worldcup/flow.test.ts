import { expect, it } from 'vitest';
import { endAfter, railCells, railGoal, toastAfter } from './flow';
import { parseGame } from './api/validation';
import { gameRecord } from './api/test-data';

it.each([
  [9, null],
  [10, 'ten'],
  [20, null],
  [30, 'thirty'],
  [59, null],
  [60, 'sixty'],
])('after %i rounds the screen that stops the flow is %s', (done, end) => {
  expect(endAfter(done)).toBe(end);
});
it.each([
  [10, null],
  [20, 20],
  [30, null],
  [40, 40],
  [50, 50],
  [60, null],
])('after %i rounds the passing notice is %s', (done, toast) => {
  expect(toastAfter(done)).toBe(toast);
});
it.each([
  [0, '30판 결과까지', 0],
  [29, '30판 결과까지', 29],
  [30, '60판 결과까지', 0],
  [60, '60판 결과까지', 30],
])('after %i rounds the rail counts toward %s', (done, label, value) => {
  expect(railGoal(done)).toEqual({ label, value, total: 30 });
});
it('keeps the thirtieth pick on the first goal until the match leaves', () => {
  expect(railGoal(30, true)).toEqual({
    label: '30판 결과까지',
    value: 30,
    total: 30,
  });
  expect(railGoal(31, true)).toEqual(railGoal(31));
});
it('fills ten rail cells from the picks, skips and next round of the game', () => {
  const game = gameRecord(2);
  game.skips = [{ roundNumber: 3, skippedAt: '2026-11-20T01:00:00Z' }];
  game.nextRoundNumber = 4;
  expect(railCells(parseGame(game))).toEqual([
    'picked',
    'picked',
    'skipped',
    'current',
    ...Array(6).fill('empty'),
  ]);
  expect(railCells(parseGame(gameRecord(10)))).toEqual(
    Array(10).fill('picked'),
  );
});
