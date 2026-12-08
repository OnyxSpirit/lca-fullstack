import { formatDate } from '../../lib/utils';
import type { ReactNode } from 'react';
import { Badge, type BadgeProps } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { financialStatusLabel } from '../../lib/userFacingLabels';

export type EmployeeRemunerationTableRow = {
  id: string;
  first_name: string;
  last_name: string;
  employee_number: string;
  agency_name: string | null;
  concession_name: string;
  period_start: string;
  salary_amount: number;
  bonus_amount: number;
  gross_amount: number;
  leave_deduction_amount: number;
  employee_contribution_amount: number;
  employer_contribution_amount: number;
  payable_amount: number;
  paid_amount: number;
  remaining_amount: number;
  currency_code: string;
  validation_status: 'DRAFT' | 'SUBMITTED' | 'VALIDATED' | 'REJECTED' | 'CANCELLED';
  payment_status: 'UNPAID' | 'PARTIAL' | 'PAID';
  budget_label: string | null;
  expense_status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'cancelled' | null;
};

export type ProviderRemunerationTableRow = {
  id: string;
  contract_reference: string;
  service_subject: string;
  provider_code: string;
  first_name: string | null;
  last_name: string | null;
  company_name: string | null;
  agency_name: string;
  source_kind: 'PERIOD' | 'FIXED' | 'INSTALLMENT';
  period_start: string | null;
  period_end: string | null;
  gross_amount: number;
  withholding_amount: number;
  net_amount: number;
  status: 'DRAFT' | 'SUBMITTED' | 'VALIDATED' | 'REJECTED' | 'CANCELLED';
  prepared_at: string;
};

const amount = (value: number, currency = 'XAF') => new Intl.NumberFormat('fr-FR', {
  style: 'currency', currency, maximumFractionDigits: 2,
}).format(value);
// La présentation des salaires ne préfixe pas les retenues et normalise le zéro signé.
const salaryAmount = (value: number, currency: string) => amount(value === 0 ? 0 : value, currency);
const amountCell = 'px-2 py-2 text-right tabular-nums whitespace-nowrap';
const cell = 'px-2 py-2 align-top';
const heading = 'px-2 py-2 font-semibold whitespace-nowrap';
const badgeVariant = (status: string): BadgeProps['variant'] => status === 'VALIDATED' ? 'success' : status === 'SUBMITTED' ? 'info' : status === 'REJECTED' || status === 'CANCELLED' ? 'danger' : 'default';

export function EmployeeRemunerationsTable<T extends EmployeeRemunerationTableRow>({ rows, renderActions, validationLabels, paymentLabels }: {
  rows: T[];
  renderActions: (row: T) => ReactNode;
  validationLabels: Record<string, string>;
  paymentLabels: Record<string, string>;
}) {
  return <Card padding="none"><div className="overflow-x-auto">
    <table className="w-full min-w-[1900px] text-left text-xs">
      <thead className="border-b bg-slate-50 text-slate-600"><tr>
        {['Employé', 'Agence', 'Période', 'Salaire de base', 'Primes', 'Salaire brut', 'Absences non rémunérées', 'Cotisations salariales', 'Charges patronales', 'Salaire net', 'Montant payé', 'Reste à payer', 'Statut', 'Budget / dépense', 'Actions'].map((label, index) => <th key={label} scope="col" className={`${heading} ${index >= 3 && index <= 11 ? 'text-right' : ''}`}>{label}</th>)}
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.id} className="border-b last:border-0 hover:bg-slate-50/60">
        <td className={cell}><b>{row.first_name} {row.last_name}</b><span className="block font-mono text-slate-500">{row.employee_number}</span></td>
        <td className={cell}>{row.agency_name ?? row.concession_name}</td>
        <td className={`${cell} whitespace-nowrap`}>{row.period_start.slice(0, 7)}</td>
        <td className={amountCell}>{salaryAmount(row.salary_amount, row.currency_code)}</td>
        <td className={amountCell}>{salaryAmount(row.bonus_amount, row.currency_code)}</td>
        <td className={amountCell}>{salaryAmount(row.gross_amount, row.currency_code)}</td>
        <td className={amountCell}>{salaryAmount(row.leave_deduction_amount, row.currency_code)}</td>
        <td className={amountCell}>{salaryAmount(row.employee_contribution_amount, row.currency_code)}</td>
        <td className={amountCell}>{salaryAmount(row.employer_contribution_amount, row.currency_code)}</td>
        <td className={`${amountCell} font-semibold`}>{salaryAmount(row.payable_amount, row.currency_code)}</td>
        <td className={amountCell}>{salaryAmount(row.paid_amount, row.currency_code)}</td>
        <td className={amountCell}>{salaryAmount(row.remaining_amount, row.currency_code)}</td>
        <td className={cell}><Badge size="xs" variant={badgeVariant(row.validation_status)}>{validationLabels[row.validation_status]}</Badge>{row.validation_status !== 'CANCELLED' && <span className="mt-1 block whitespace-nowrap text-slate-500">{paymentLabels[row.payment_status]}</span>}</td>
        <td className={cell}><span className="block max-w-44 break-words">{row.budget_label ?? 'Non imputée'}</span><span className="block text-slate-500">Dépense : {row.expense_status ? financialStatusLabel(row.expense_status) : '—'}</span></td>
        <td className={`${cell} min-w-56`}><div className="flex flex-wrap gap-1">{renderActions(row)}</div></td>
      </tr>)}</tbody>
    </table>
  </div></Card>;
}

export function ProviderRemunerationsTable<T extends ProviderRemunerationTableRow>({ rows, renderActions, labels }: {
  rows: T[];
  renderActions: (row: T) => ReactNode;
  labels: Record<string, string>;
}) {
  return <Card padding="none"><div className="overflow-x-auto">
    <table className="w-full min-w-[1250px] text-left text-xs">
      <thead className="border-b bg-slate-50 text-slate-600"><tr>
        {['Prestataire', 'Contrat / prestation', 'Agence', 'Nature', 'Période', 'Constatée le', 'Montant brut', 'Retenue', 'Montant net', 'Statut', 'Actions'].map((label, index) => <th key={label} scope="col" className={`${heading} ${index >= 6 && index <= 8 ? 'text-right' : ''}`}>{label}</th>)}
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.id} className="border-b last:border-0 hover:bg-slate-50/60">
        <td className={cell}><b>{row.company_name ?? `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()}</b><span className="block font-mono text-slate-500">{row.provider_code}</span></td>
        <td className={cell}><b>{row.contract_reference}</b><span className="block max-w-64 break-words text-slate-500">{row.service_subject}</span></td>
        <td className={cell}>{row.agency_name}</td>
        <td className={cell}>{labels[row.source_kind]}</td>
        <td className={`${cell} whitespace-nowrap`}>{row.period_start ?? '—'}{row.period_end && row.period_end !== row.period_start ? ` au ${row.period_end}` : ''}</td>
        <td className={`${cell} whitespace-nowrap`}>{formatDate(row.prepared_at)}</td>
        <td className={amountCell}>{amount(row.gross_amount)}</td>
        <td className={amountCell}>−{amount(row.withholding_amount)}</td>
        <td className={`${amountCell} font-semibold`}>{amount(row.net_amount)}</td>
        <td className={cell}><Badge size="xs" variant={badgeVariant(row.status)}>{labels[row.status]}</Badge></td>
        <td className={`${cell} min-w-48`}><div className="flex flex-wrap gap-1">{renderActions(row)}</div></td>
      </tr>)}</tbody>
    </table>
  </div></Card>;
}
