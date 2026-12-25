import { expect, it } from 'vitest';
import {
  hasWorldcupStart,
  withoutWorldcupStart,
  worldcupStartUrl,
} from './start-link';

it('makes a link that only opens the worldcup', () => {
  expect(worldcupStartUrl('https://example.test')).toBe(
    'https://example.test/?worldcup=start',
  );
});
it('finds the start value among other queries', () => {
  expect(hasWorldcupStart('?a=1&worldcup=start')).toBe(true);
  expect(hasWorldcupStart('?worldcup=other')).toBe(false);
  expect(hasWorldcupStart('')).toBe(false);
});
it('takes out only its own value and leaves the rest as written', () => {
  expect(withoutWorldcupStart('?worldcup=start')).toBe('');
  expect(withoutWorldcupStart('?a=x%20y&worldcup=start&flag')).toBe(
    '?a=x%20y&flag',
  );
});
