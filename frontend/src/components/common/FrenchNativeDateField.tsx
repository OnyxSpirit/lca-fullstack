import { useEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { formatBusinessLocalDateTime, formatDate } from '../../lib/utils';
import { frenchDateToIso } from './FrenchDateInput';

type DateKind = 'date' | 'datetime-local';
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { kind?: DateKind };

function toDisplay(value: string, kind: DateKind) {
  if (!value) return '';
  return kind === 'date' ? formatDate(value) : formatBusinessLocalDateTime(value);
}

export function frenchDateTimeToLocalIso(value: string): string | null {
  const match = /^(\d{2}\/\d{2}\/\d{4}) à (\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const date = frenchDateToIso(match[1]);
  const hour = Number(match[2]), minute = Number(match[3]);
  if (!date || hour > 23 || minute > 59) return null;
  return `${date}T${match[2]}:${match[3]}`;
}

const layoutToken = /^(?:m[trblxy]?-.+|w-.+|min-w-.+|max-w-.+|block|inline-block|flex-1|grow|shrink|self-.+)$/;

/** Keeps native form values, min/max validation and the browser calendar while showing a French civil date. */
export function FrenchNativeDateField({ kind = 'date', value, defaultValue, onChange, className = '', name, min, max, required, readOnly, disabled, style, onBlur, placeholder, ...rest }: Props) {
  const initial = String(value ?? defaultValue ?? '');
  const [technical, setTechnical] = useState(initial);
  const [display, setDisplay] = useState(() => toDisplay(initial, kind));
  const nativeRef = useRef<HTMLInputElement>(null);
  const visibleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setTechnical(initial);
    setDisplay(toDisplay(initial, kind));
    visibleRef.current?.setCustomValidity('');
  }, [initial, kind]);

  const tokens = className.split(/\s+/).filter(Boolean);
  const wrapperClass = tokens.filter(token => layoutToken.test(token)).join(' ');
  const inputClass = tokens.filter(token => !layoutToken.test(token)).join(' ');
  const stretch = tokens.some(token => /^(?:w-|min-w-|max-w-|flex-1$)/.test(token)) || style?.width != null;
  const innerClass = `relative inline-block max-w-full align-middle${stretch ? ' w-full' : ''}`;
  const nativeClass = `${inputClass}${stretch ? ' w-full' : ''}`;
  const lower = min == null ? '' : String(min);
  const upper = max == null ? '' : String(max);

  const notify = (event: ChangeEvent<HTMLInputElement>, next: string) => {
    setTechnical(next);
    setDisplay(toDisplay(next, kind));
    const native = nativeRef.current;
    if (native) native.value = next;
    visibleRef.current?.setCustomValidity('');
    if (native && onChange) {
      const adapted = Object.create(event) as ChangeEvent<HTMLInputElement>;
      Object.defineProperties(adapted, { target: { value: native }, currentTarget: { value: native } });
      onChange(adapted);
    }
  };

  return <span className={`${tokens.includes('block') ? '' : 'inline-block'} ${wrapperClass}`} style={style}>
    <span className={innerClass}>
      <input {...rest} ref={visibleRef} type="text" inputMode="numeric" className={`${nativeClass} absolute inset-0 h-full w-full`}
        value={display} placeholder={placeholder ?? (kind === 'date' ? 'JJ/MM/AAAA' : 'JJ/MM/AAAA à HH:mm')} required={required} readOnly={readOnly} disabled={disabled}
        onBlur={onBlur} onChange={event => {
          const shown = event.target.value;
          setDisplay(shown);
          if (!shown) { notify(event, ''); return; }
          const next = kind === 'date' ? frenchDateToIso(shown) : frenchDateTimeToLocalIso(shown);
          if (!next || lower && next < lower || upper && next > upper) {
            event.target.setCustomValidity('Saisissez une date valide dans la période autorisée.');
            return;
          }
          notify(event, next);
        }} />
      <input ref={nativeRef} type={kind} className={nativeClass} name={name} value={technical} min={min} max={max}
        required={required} readOnly={readOnly} disabled={disabled} onChange={() => {}}
        tabIndex={-1} aria-hidden="true" style={{ opacity: 0, pointerEvents: 'none' }} />
      <input type={kind} className={`${nativeClass} absolute inset-0 h-full w-full`} value={technical} min={min} max={max}
        readOnly={readOnly} disabled={disabled} tabIndex={-1} aria-hidden="true"
        style={{ backgroundColor: 'transparent', color: 'transparent', clipPath: 'inset(0 0 0 calc(100% - 28px))', cursor: 'pointer' }}
        onChange={event => notify(event, event.target.value)} />
    </span>
  </span>;
}
