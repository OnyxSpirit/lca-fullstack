import { useEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { CalendarDays } from 'lucide-react';
import { createPortal } from 'react-dom';
import { formatBusinessLocalDateTime, formatDate } from '../../lib/utils';
import { frenchDateToIso } from './FrenchDateInput';

type DateKind = 'date' | 'datetime-local';
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { kind?: DateKind };
const months = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const weekdays = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
const pad = (value: number) => String(value).padStart(2, '0');
const isoDay = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;
const inRange = (value: string, lower: string, upper: string) => (!lower || value >= lower) && (!upper || value <= upper);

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

/** French calendar UI backed by the original native ISO form value. */
export function FrenchNativeDateField({ kind = 'date', value, defaultValue, onChange, className = '', name, min, max, required, readOnly, disabled, style, onBlur, placeholder, ...rest }: Props) {
  const initial = String(value ?? defaultValue ?? '');
  const [technical, setTechnical] = useState(initial);
  const [display, setDisplay] = useState(() => toDisplay(initial, kind));
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const today = new Date();
    return { year: Number(initial.slice(0, 4)) || today.getFullYear(), month: initial ? Number(initial.slice(5, 7)) - 1 : today.getMonth() };
  });
  const [yearDraft, setYearDraft] = useState(() => String(Number(initial.slice(0, 4)) || new Date().getFullYear()));
  const nativeRef = useRef<HTMLInputElement>(null);
  const visibleRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 288 });
  const lower = min == null ? '' : String(min);
  const upper = max == null ? '' : String(max);

  useEffect(() => {
    setTechnical(initial);
    setDisplay(toDisplay(initial, kind));
    visibleRef.current?.setCustomValidity('');
  }, [initial, kind]);
  useEffect(() => setYearDraft(String(view.year)), [view.year]);
  useEffect(() => {
    const form = nativeRef.current?.form;
    if (!form || value !== undefined) return;
    const reset = () => queueMicrotask(() => {
      const next = String(defaultValue ?? '');
      setTechnical(next);
      setDisplay(toDisplay(next, kind));
      if (nativeRef.current) nativeRef.current.value = next;
      visibleRef.current?.setCustomValidity('');
      setOpen(false);
    });
    form.addEventListener('reset', reset);
    return () => form.removeEventListener('reset', reset);
  }, [value, defaultValue, kind]);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const height = kind === 'date' ? 335 : 395;
      const below = window.innerHeight - rect.bottom >= height || rect.top < height;
      const width = Math.min(288, window.innerWidth - 16);
      setPosition({ top: Math.max(8, below ? rect.bottom + 4 : rect.top - height - 4), left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)), width });
    };
    place();
    const outside = (event: Event) => { if (!rootRef.current?.contains(event.target as Node) && !dialogRef.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('click', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('click', outside); document.removeEventListener('keydown', escape); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open, kind]);

  const tokens = className.split(/\s+/).filter(Boolean);
  const wrapperClass = tokens.filter(token => layoutToken.test(token)).join(' ');
  const inputClass = tokens.filter(token => !layoutToken.test(token)).join(' ');
  const stretch = tokens.some(token => /^(?:w-|min-w-|max-w-|flex-1$)/.test(token)) || style?.width != null;
  const nativeClass = `${inputClass}${stretch ? ' w-full' : ''}`;

  const notify = (event: ChangeEvent<HTMLInputElement> | null, next: string) => {
    setTechnical(next);
    setDisplay(toDisplay(next, kind));
    const native = nativeRef.current;
    if (native) native.value = next;
    visibleRef.current?.setCustomValidity('');
    if (native && onChange) {
      const adapted = event ? Object.create(event) as ChangeEvent<HTMLInputElement> : {} as ChangeEvent<HTMLInputElement>;
      const target = kind === 'date' ? native : { value: next, validity: native.validity, name, type: kind } as HTMLInputElement;
      Object.defineProperties(adapted, { target: { value: target }, currentTarget: { value: target } });
      onChange(adapted);
    }
  };

  const changeMonth = (delta: number) => setView(current => {
    const date = new Date(Date.UTC(current.year, current.month + delta, 1));
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
  });
  const openCalendar = () => {
    if (disabled || readOnly) return;
    const today = new Date();
    setView({ year: Number(technical.slice(0, 4)) || today.getFullYear(), month: technical ? Number(technical.slice(5, 7)) - 1 : today.getMonth() });
    setOpen(current => !current);
  };
  const selectedDay = technical.slice(0, 10);
  const suffix = kind === 'datetime-local' ? (technical.slice(10) || 'T00:00') : '';
  const selectedSeconds = /^T\d{2}:\d{2}(:\d{2}(?:\.\d+)?)$/.exec(suffix)?.[1] ?? '';
  const selectedHour = Number(technical.slice(11, 13)) || 0;
  const selectedMinute = Number(technical.slice(14, 16)) || 0;
  const firstWeekday = (new Date(Date.UTC(view.year, view.month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 }, (_, index) => index - firstWeekday + 1);
  const chooseDay = (day: number) => {
    const date = isoDay(view.year, view.month, day);
    let next = date + suffix;
    if (lower && next < lower && date === lower.slice(0, 10)) next = lower;
    if (upper && next > upper && date === upper.slice(0, 10)) next = upper;
    if (!inRange(next, lower, upper)) return;
    notify(null, next);
    if (kind === 'date') setOpen(false);
  };
  const chooseTime = (hour: number, minute: number) => {
    const date = selectedDay || isoDay(view.year, view.month, 1);
    const next = `${date}T${pad(hour)}:${pad(minute)}${selectedSeconds}`;
    if (inRange(next, lower, upper)) notify(null, next);
  };

  return <span ref={rootRef} className={`${tokens.includes('block') ? '' : 'inline-block'} ${wrapperClass}`} style={style}>
    <span className={`relative inline-block max-w-full align-middle${stretch ? ' w-full' : ''}`}>
      <input {...rest} ref={visibleRef} type="text" inputMode="numeric" className={`${nativeClass} absolute inset-0 h-full w-full pr-10`}
        value={display} placeholder={placeholder ?? (kind === 'date' ? 'JJ/MM/AAAA' : 'JJ/MM/AAAA à HH:mm')} required={required} readOnly={readOnly} disabled={disabled}
        onBlur={onBlur} onChange={event => {
          const shown = event.target.value;
          setDisplay(shown);
          if (!shown) { notify(event, ''); return; }
          const parsed = kind === 'date' ? frenchDateToIso(shown) : frenchDateTimeToLocalIso(shown);
          const next = parsed && kind === 'datetime-local' ? parsed + selectedSeconds : parsed;
          if (!next || !inRange(next, lower, upper)) {
            event.target.setCustomValidity('Saisissez une date valide dans la période autorisée.');
            return;
          }
          notify(event, next);
        }} />
      <input ref={nativeRef} type={kind} className={nativeClass} name={kind === 'date' ? name : undefined} value={technical} min={min} max={max}
        step={kind === 'datetime-local' ? rest.step ?? 'any' : rest.step}
        required={required} readOnly={readOnly} disabled={disabled} onChange={() => {}}
        tabIndex={-1} aria-hidden="true" style={{ opacity: 0, pointerEvents: 'none' }} />
      {kind === 'datetime-local' && <input type="hidden" name={name} value={technical} disabled={disabled} readOnly />}
      <button ref={triggerRef} type="button" aria-label={kind === 'date' ? 'Ouvrir le calendrier' : 'Ouvrir le calendrier et l’heure'} aria-expanded={open}
        disabled={disabled || readOnly} onClick={openCalendar}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-slate-500 hover:text-[#8f1722] disabled:cursor-not-allowed disabled:opacity-50">
        <CalendarDays className="h-4 w-4" aria-hidden="true" />
      </button>
      {open && createPortal(<div ref={dialogRef} role="dialog" aria-label={kind === 'date' ? 'Calendrier' : 'Calendrier et heure'}
        style={position} className="fixed z-[1000] w-72 rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-xl">
        <div className="mb-2 flex items-center gap-1">
          <button type="button" aria-label="Mois précédent" onClick={() => changeMonth(-1)} className="rounded px-2 py-1 hover:bg-slate-100">‹</button>
          <select aria-label="Mois" value={view.month} onChange={event => setView(current => ({ ...current, month: Number(event.target.value) }))}
            className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-1 py-1">
            {months.map((month, index) => <option key={month} value={index}>{month}</option>)}
          </select>
          <input type="number" aria-label="Année" min="1000" max="9999" value={yearDraft}
            onChange={event => { const next = event.target.value; setYearDraft(next); const year = Number(next); if (/^\d{4}$/.test(next) && year >= 1000 && year <= 9999) setView(current => ({ ...current, year })); }}
            onBlur={() => setYearDraft(String(view.year))}
            className="w-16 rounded border border-slate-200 px-1 py-1 text-center" />
          <button type="button" aria-label="Mois suivant" onClick={() => changeMonth(1)} className="rounded px-2 py-1 hover:bg-slate-100">›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map(day => <span key={day} className="py-1 text-xs font-semibold text-slate-500">{day}</span>)}
          {cells.map((day, index) => day < 1 || day > daysInMonth ? <span key={`empty-${index}`} /> : <button
            key={day} type="button" aria-label={`${pad(day)}/${pad(view.month + 1)}/${view.year}`}
            disabled={!inRange(isoDay(view.year, view.month, day), lower.slice(0, 10), upper.slice(0, 10))}
            aria-pressed={selectedDay === isoDay(view.year, view.month, day)} onClick={() => chooseDay(day)}
            className={`rounded py-1 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30 ${selectedDay === isoDay(view.year, view.month, day) ? 'bg-[#8f1722] text-white hover:bg-[#8f1722]' : ''}`}>{day}</button>)}
        </div>
        {kind === 'datetime-local' && <div className="mt-3 flex items-center gap-2 border-t border-slate-200 pt-3">
          <span className="text-xs font-semibold">Heure</span>
          <select aria-label="Heures" value={pad(selectedHour)} disabled={!selectedDay} onChange={event => chooseTime(Number(event.target.value), selectedMinute)}
            className="rounded border border-slate-200 bg-white px-2 py-1">
            {Array.from({ length: 24 }, (_, hour) => {
              const start = `${selectedDay}T${pad(hour)}:00`, end = `${selectedDay}T${pad(hour)}:59:59.999`;
              return <option key={hour} value={pad(hour)} disabled={Boolean(selectedDay && (lower && end < lower || upper && start > upper))}>{pad(hour)}</option>;
            })}
          </select><span>:</span>
          <select aria-label="Minutes" value={pad(selectedMinute)} disabled={!selectedDay} onChange={event => chooseTime(selectedHour, Number(event.target.value))}
            className="rounded border border-slate-200 bg-white px-2 py-1">
            {Array.from({ length: 60 }, (_, minute) => <option key={minute} value={pad(minute)}
              disabled={Boolean(selectedDay && !inRange(`${selectedDay}T${pad(selectedHour)}:${pad(minute)}${selectedSeconds}`, lower, upper))}>{pad(minute)}</option>)}
          </select>
          <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded px-2 py-1 text-[#8f1722] hover:bg-rose-50">OK</button>
        </div>}
      </div>, document.body)}
    </span>
  </span>;
}
