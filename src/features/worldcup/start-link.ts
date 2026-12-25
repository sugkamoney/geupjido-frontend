/** Opens the worldcup once on `/` and `/map-exploration`. Says nothing else. */
const NAME = 'worldcup';
const VALUE = 'start';

export const worldcupStartUrl = (origin: string) =>
  `${origin}/?${NAME}=${VALUE}`;
export const hasWorldcupStart = (search: string) =>
  new URLSearchParams(search).get(NAME) === VALUE;
/** Leaves the other queries exactly as they were written. */
export function withoutWorldcupStart(search: string) {
  const rest = search
    .slice(1)
    .split('&')
    .filter((part) => part && !part.startsWith(`${NAME}=`));
  return rest.length ? `?${rest.join('&')}` : '';
}
