/** Échéance inclusive : veille de l’anniversaire ; fin de mois conservée. */
export function contractEndDate(start: string, months: number | null): string | null {
  if (!start || !months) return null;
  const [year, month, day] = start.split('-').map(Number);
  if (!year || !month || !day) return null;
  const targetMonth = month - 1 + months;
  const targetYear = year + Math.floor(targetMonth / 12);
  const monthIndex = targetMonth % 12;
  const lastDay = new Date(Date.UTC(targetYear, monthIndex + 1, 0)).getUTCDate();
  const startLastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day === startLastDay || day > lastDay) return new Date(Date.UTC(targetYear, monthIndex, lastDay)).toISOString().slice(0, 10);
  const exclusive = new Date(Date.UTC(targetYear, monthIndex, day));
  exclusive.setUTCDate(exclusive.getUTCDate() - 1);
  return exclusive.toISOString().slice(0, 10);
}

export function providerContractEndDate(start: string, value: number | null, unit: 'DAY' | 'MONTH' | 'YEAR' | null): string | null {
  if (!start || !value || !unit) return null;
  if (unit === 'MONTH') return contractEndDate(start, value);
  if (unit === 'YEAR') return contractEndDate(start, value * 12);
  if (unit !== 'DAY' || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isInteger(value) || value < 1 || value > 600) return null;
  const [year, month, day] = start.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.toISOString().slice(0, 10) !== start) return null;
  date.setUTCDate(date.getUTCDate() + value - 1);
  return date.toISOString().slice(0, 10);
}

export function addContractOffsetDays(start: string, days: number): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isInteger(days) || days < 0) return null;
  const [year, month, day] = start.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.toISOString().slice(0, 10) !== start) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
