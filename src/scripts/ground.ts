/** '#rrggbb' as three numbers from 0 to 1. */
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** One plain colour out of three (nine numbers in a row), for what can only have one: the ground under the colours that flow,
    Safari's strips, the bar of Android. The first with some of the second, the light or the dark one: all three would mix to grey. */
export const groundOf = (three: number[]) => `rgb(${[0, 1, 2].map((i) => Math.round((three[i] * 0.6 + three[i + 3] * 0.4) * 255)).join(', ')})`;
