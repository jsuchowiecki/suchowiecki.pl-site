const formatter = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const formatMonth = (yearMonth: string): string =>
  formatter.format(new Date(`${yearMonth}-01T00:00:00Z`));
