// Plain words for the codes used in the data.
export const TEXTURE = { straight: 'Straight', wavy: 'Wavy', curly: 'Curly', coily: 'Coily' };
export const DENSITY = { fine: 'Fine', medium: 'Medium', thick: 'Thick' };
export const LENGTH = { buzz: 'Buzzed', short: 'Short', medium: 'Medium', long: 'Long' };
export const UPKEEP = { low: '3 minutes or less a day', medium: '5 to 8 minutes a day', high: '9 minutes or more a day' };
/** What a cut really takes each morning: its own figure when the book has one, else the band it belongs to. */
export const minutesFor = (style) => {
  const m = style.styling?.minutes;
  return Number.isFinite(m) ? `About ${m} ${m === 1 ? 'minute' : 'minutes'} a day` : UPKEEP[style.upkeep];
};
/** How far to trust the shape. The figures are the held-out test in js/scan/ACCURACY.md. */
const tested = (level, second) => ({
  high: 'A clear reading. In our tests, clear readings matched the shape a person had picked 7 times in 10.',
  medium: `A fair reading. In our tests, fair readings matched the shape a person had picked about half the time${second ? `, and the top two covered it 3 times in 4. So give ${second} real weight` : ''}.`,
  low: `A close call. In our tests, close calls matched the shape a person had picked only 1 time in 3. ${second ? 'Treat both shapes as yours.' : 'Treat it as a best guess.'}`,
}[level]);
/** No test photos were labelled diamond or triangle, so those two can't borrow the figures. */
export const confidence = (level, first, second) => (['diamond', 'triangle'].includes(first)
  ? `${CONFIDENCE_SHORT[level]}. We had no labelled ${first} faces to test against, so go by the measurements${second ? ` and give ${second} real weight` : ''}.`
  : tested(level, second));
export const CONFIDENCE_SHORT = { high: 'A clear reading', medium: 'A fair reading', low: 'A close call' };
export const everyWeeks = (n) => (n === 1 ? 'Every week' : `Every ${n} weeks`);
/** "an oval", "a round": the shape names as used inside a sentence. */
export const article = (shape) => `${/^[aeiou]/i.test(shape) ? 'an' : 'a'} ${shape.toLowerCase()}`;
