import { expect, it } from 'vitest';
import voteBox from './assets/vote-box.png?inline';

it('ships the 66px vote box illustration at a small size', () => {
  // A base64 data URL is 4/3 of the file size.
  const bytes = ((voteBox.length - voteBox.indexOf(',') - 1) * 3) / 4;
  expect(bytes).toBeGreaterThan(1_000);
  expect(bytes).toBeLessThan(60_000);
});
