import { useEffect, useState, type InputHTMLAttributes } from 'react';
import { formatDate } from '../../lib/utils';

export function frenchDateToIso(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null;
  return `${year}-${month}-${day}`;
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string;
  onChange: (isoDate: string) => void;
};

export function FrenchDateInput({ value, onChange, onBlur, ...props }: Props) {
  const [display, setDisplay] = useState(value ? formatDate(value) : '');
  useEffect(() => { setDisplay(value ? formatDate(value) : ''); }, [value]);
  return <input {...props} type="text" inputMode="numeric" placeholder="JJ/MM/AAAA" value={display}
    onChange={event => {
      const next = event.target.value;
      setDisplay(next);
      if (!next) onChange('');
      else {
        const iso = frenchDateToIso(next);
        if (iso) onChange(iso);
      }
    }}
    onBlur={event => {
      if (display && !frenchDateToIso(display)) setDisplay(value ? formatDate(value) : '');
      onBlur?.(event);
    }} />;
}
