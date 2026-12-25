export type Ratio =
  { kind: 'visible'; values: readonly [number, number] } | { kind: 'hidden' };
export function progressDelay(ratio: Ratio, reduced: boolean) {
  return ratio.kind === 'visible' && !reduced ? 1100 : 600;
}
function endsWithFinalConsonant(name: string) {
  const code = name.charCodeAt(name.length - 1);
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
}
export function objectParticle(name: string) {
  return endsWithFinalConsonant(name) ? '을' : '를';
}
/** Only the zone filter can be empty; a sparse full list hides the timeline. */
export function emptyZoneTimeline(zoneName: string) {
  return `${zoneName}${endsWithFinalConsonant(zoneName) ? '이' : '가'} 나온 판이 아직 없어요. 전체를 눌러 다른 판을 보세요.`;
}
