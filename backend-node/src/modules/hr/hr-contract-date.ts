import { HttpError } from '../../shared/http-error.js';

/** Échéance inclusive : veille de l’anniversaire ; une date de fin de mois reste en fin de mois. */
export function contractualEndDate(start: string, months: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isInteger(months) || months < 1 || months > 600)
    throw new HttpError(400, 'Date de début ou durée contractuelle invalide.');
  const [year, month, day] = start.split('-').map(Number);
  const startDate = new Date(Date.UTC(year!, month! - 1, day!));
  if (startDate.toISOString().slice(0, 10) !== start) throw new HttpError(400, 'Date de début invalide.');
  const targetMonth = month! - 1 + months;
  const targetYear = year! + Math.floor(targetMonth / 12);
  const monthIndex = targetMonth % 12;
  const lastDay = new Date(Date.UTC(targetYear, monthIndex + 1, 0)).getUTCDate();
  const startLastDay = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  if (day === startLastDay || day! > lastDay) return new Date(Date.UTC(targetYear, monthIndex, lastDay)).toISOString().slice(0, 10);
  const exclusive = new Date(Date.UTC(targetYear, monthIndex, day!));
  exclusive.setUTCDate(exclusive.getUTCDate() - 1);
  return exclusive.toISOString().slice(0, 10);
}

export function providerContractEndDate(start: string, value: number, unit: 'DAY' | 'MONTH' | 'YEAR'): string {
  if (unit === 'MONTH') return contractualEndDate(start, value);
  if (unit === 'YEAR') return contractualEndDate(start, value * 12);
  if (unit !== 'DAY' || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isInteger(value) || value < 1 || value > 600)
    throw new HttpError(400, 'Durée du contrat prestataire invalide.');
  const [year, month, day] = start.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  if (date.toISOString().slice(0, 10) !== start) throw new HttpError(400, 'Date de début invalide.');
  date.setUTCDate(date.getUTCDate() + value - 1);
  return date.toISOString().slice(0, 10);
}
