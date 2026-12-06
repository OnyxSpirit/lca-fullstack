import type { RowDataPacket } from 'mysql2/promise';
import { HttpError } from '../../shared/http-error.js';
import { providerContractEndDate } from './hr-contract-date.js';

export type ProviderDurationUnit = 'DAY' | 'MONTH' | 'YEAR';
export type ProviderCompensationMode = 'PERIODIC' | 'FIXED' | 'INSTALLMENTS';
export type InstallmentTemplate = { offsetDays: number; amount: number; description: string | null };
export type ProviderModel = {
  subject: string;
  durationValue: number | null;
  durationUnit: ProviderDurationUnit | null;
  compensationMode: ProviderCompensationMode;
  periodicity: 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | null;
  amount: number;
  paymentTerms: string | null;
  specialConditions: string | null;
  installments: InstallmentTemplate[];
};

const optionalText = (value: unknown, label: string, max: number) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > max) throw new HttpError(400, `${label} trop long.`);
  return text || null;
};
const amount = (value: unknown) => {
  const raw = String(value ?? '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || Number(raw) <= 0)
    throw new HttpError(400, 'Montant contractuel par défaut invalide.');
  return Number(raw);
};

export function parseProviderModel(body: Record<string, unknown>, durationKind: string): ProviderModel {
  const subject = optionalText(body.providerServiceSubject, 'Objet de la prestation', 190);
  if (!subject) throw new HttpError(400, 'Objet de la prestation obligatoire.');
  const compensationMode = String(body.providerCompensationMode ?? '');
  if (!['PERIODIC', 'FIXED', 'INSTALLMENTS'].includes(compensationMode)) throw new HttpError(400, 'Modalité de rémunération invalide.');
  const mode = compensationMode as ProviderCompensationMode;
  const periodicity = mode === 'PERIODIC' ? String(body.providerPeriodicity ?? '') : null;
  if (mode === 'PERIODIC' && !['MONTHLY', 'QUARTERLY', 'YEARLY'].includes(periodicity!))
    throw new HttpError(400, 'Périodicité de rémunération invalide.');
  if (mode !== 'PERIODIC' && body.providerPeriodicity != null && body.providerPeriodicity !== '')
    throw new HttpError(400, 'La périodicité est réservée à la rémunération périodique.');
  const contractualAmount = amount(body.providerContractualAmount);
  let durationValue: number | null = null;
  let durationUnit: ProviderDurationUnit | null = null;
  if (durationKind === 'FIXED_TERM') {
    const value = Number(body.providerDurationValue), unit = String(body.providerDurationUnit ?? '');
    if (!Number.isInteger(value) || value < 1 || !['DAY', 'MONTH', 'YEAR'].includes(unit) ||
        (unit === 'YEAR' ? value > 50 : value > 600)) throw new HttpError(400, 'Durée du modèle prestataire invalide.');
    durationValue = value;
    durationUnit = unit as ProviderDurationUnit;
  } else if (body.providerDurationValue != null && body.providerDurationValue !== '' || body.providerDurationUnit != null && body.providerDurationUnit !== '') {
    throw new HttpError(400, 'Une durée indéterminée ne comporte pas de durée chiffrée.');
  }
  const rawInstallments = body.providerInstallmentsTemplate;
  if (mode !== 'INSTALLMENTS' && Array.isArray(rawInstallments) && rawInstallments.length)
    throw new HttpError(400, 'L’échéancier est réservé à la rémunération par échéances.');
  if (mode === 'INSTALLMENTS' && (!Array.isArray(rawInstallments) || !rawInstallments.length || rawInstallments.length > 100))
    throw new HttpError(400, 'Échéancier du modèle obligatoire.');
  const installments = mode === 'INSTALLMENTS' ? (rawInstallments as unknown[]).map(raw => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const offsetDays = Number(item.offsetDays), dueAmount = amount(item.amount);
    if (!Number.isSafeInteger(offsetDays) || offsetDays < 0 || offsetDays > 18250)
      throw new HttpError(400, 'Décalage d’échéance invalide.');
    return { offsetDays, amount: dueAmount, description: optionalText(item.description, 'Description échéance', 500) };
  }) : [];
  if (installments.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) !== Math.round(contractualAmount * 100) && mode === 'INSTALLMENTS')
    throw new HttpError(400, 'La somme des échéances doit correspondre au forfait global.');
  return {
    subject, durationValue, durationUnit, compensationMode: mode,
    periodicity: periodicity as ProviderModel['periodicity'], amount: contractualAmount,
    paymentTerms: optionalText(body.providerPaymentTerms, 'Modalités de rémunération', 4000),
    specialConditions: optionalText(body.providerSpecialConditions, 'Conditions particulières', 4000),
    installments,
  };
}

export function providerModelDuration(type: RowDataPacket): { value: number | null; unit: ProviderDurationUnit | null } {
  if (type.duration_kind === 'INDEFINITE') return { value: null, unit: null };
  if (type.provider_duration_value != null && type.provider_duration_unit != null)
    return { value: Number(type.provider_duration_value), unit: type.provider_duration_unit as ProviderDurationUnit };
  if (type.standard_duration_months != null)
    return { value: Number(type.standard_duration_months), unit: 'MONTH' };
  throw new HttpError(409, 'Durée du modèle prestataire non configurée.');
}

export function providerModelEnd(type: RowDataPacket, start: string): string | null {
  const duration = providerModelDuration(type);
  return duration.value && duration.unit ? providerContractEndDate(start, duration.value, duration.unit) : null;
}

export function templateSchedule(type: RowDataPacket, start: string, end: string | null): Array<{ order: number; dueDate: string; amount: number; description: string | null }> {
  if (type.provider_compensation_mode !== 'INSTALLMENTS') return [];
  const raw = typeof type.provider_installments_template === 'string' ? JSON.parse(type.provider_installments_template) : type.provider_installments_template;
  if (!Array.isArray(raw) || !raw.length) throw new HttpError(409, 'Échéancier du modèle prestataire non configuré.');
  return raw.map((item: InstallmentTemplate, index: number) => {
    const date = new Date(`${start}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + item.offsetDays);
    const dueDate = date.toISOString().slice(0, 10);
    if (end && dueDate > end) throw new HttpError(409, 'Une échéance du modèle dépasse la fin contractuelle.');
    return { order: index + 1, dueDate, amount: Number(item.amount), description: item.description ?? null };
  });
}
