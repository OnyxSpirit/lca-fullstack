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
