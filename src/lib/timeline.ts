/** First month on the career axis. */
export const AXIS_START = '2014-01';

/** Set TIMELINE_TODAY=YYYY-MM to freeze the axis, for example in screenshot tests. */
export const today = process.env['TIMELINE_TODAY'] ?? new Date().toISOString().slice(0, 7);

const toMonths = (yearMonth: string): number => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(yearMonth);
  if (!match) throw new Error(`Expected YYYY-MM, got "${yearMonth}"`);
  return Number(match[1]) * 12 + Number(match[2]) - 1;
};

/** Grid line of the first day of a month. The axis starts at line 1. */
export const lineOf = (yearMonth: string): number => {
  const line = toMonths(yearMonth) - toMonths(AXIS_START) + 1;
  if (line < 1) throw new Error(`${yearMonth} is before the axis start, ${AXIS_START}`);
  return line;
};

/** The current month is drawn in full, so the axis ends one line after it starts. */
export const END_LINE = lineOf(today) + 1;
export const MONTHS = END_LINE - 1;

export const spanOf = ({ start, end }: { start: string; end?: string | undefined }) => {
  const from = lineOf(start);
  const to = end ? lineOf(end) : END_LINE;
  if (to <= from || to > END_LINE) throw new Error(`Cannot draw ${start} to ${end ?? 'today'}`);
  return { from, to, months: to - from };
};

/** Below this length a bar cannot hold its own name, so the name stands next to it. */
export const LABEL_FITS_FROM = 18;

/** A year needs this much room before the axis ends, or its label would be cut. */
const YEAR_LABEL_MONTHS = 6;

export const axisYears = (): { year: number; line: number }[] => {
  const first = Number(AXIS_START.slice(0, 4));
  const last = Number(today.slice(0, 4));
  return Array.from({ length: last - first + 1 }, (_, i) => ({
    year: first + i,
    line: lineOf(`${first + i}-01`),
  })).filter(({ line }) => END_LINE - line >= YEAR_LABEL_MONTHS);
};
