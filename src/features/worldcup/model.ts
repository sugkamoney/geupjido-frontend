export type Ratio =
  { kind: 'visible'; values: readonly [number, number] } | { kind: 'hidden' };
/** How long a pick stays on screen. `window` is the desktop window. */
export function progressDelay(
  ratio: Ratio | undefined,
  reduced: boolean,
  window = false,
) {
  if (reduced) return 600;
  const visible = ratio?.kind === 'visible';
  if (window) return visible ? 700 : 450;
  return visible ? 1100 : 600;
}
/** The type size that keeps a name `width`px wide at 26px on one line. */
export function fitName(width: number, room: number) {
  return Math.max(17, Math.min(26, Math.floor((26 * room) / width)));
}
function endsWithFinalConsonant(name: string) {
  const code = name.charCodeAt(name.length - 1);
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
}
export function objectParticle(name: string) {
  return endsWithFinalConsonant(name) ? '을' : '를';
}
export function companionParticle(name: string) {
  return endsWithFinalConsonant(name) ? '과' : '와';
}
/** Only the zone filter can be empty; a sparse full list hides the timeline. */
export function emptyZoneTimeline(zoneName: string) {
  return `${zoneName}${endsWithFinalConsonant(zoneName) ? '이' : '가'} 나온 판이 아직 없어요. 전체를 눌러 다른 판을 보세요.`;
}
