export const KYIV_WINTER_OFFSET_HOURS = 2;

export function yearStartUtc(year) {
  return new Date(
    Date.UTC(year, 0, 1) - KYIV_WINTER_OFFSET_HOURS * 3600 * 1000,
  );
}

export function hoursInYear(year) {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return (leap ? 366 : 365) * 24;
}

export function yearRange(year) {
  const from = yearStartUtc(year);
  const expectedHours = hoursInYear(year);
  const to = new Date(from.getTime() + expectedHours * 3600 * 1000);
  return { from, to, expectedHours };
}
