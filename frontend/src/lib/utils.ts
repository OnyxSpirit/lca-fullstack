import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import {BUSINESS_TIME_ZONE,parseApiInstant} from "./businessDateTime";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "XAF"): string {
  return new Intl.NumberFormat("fr-CG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount).replace(/[\u00a0\u202f]/g," ");
}

export function currencyLabel(currency: string): string {
  return currency === "XAF" ? "FCFA" : currency;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(value).replace(/[\u00a0\u202f]/g," ");
}

export function formatPartQuantity(value:number):string {return new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(value).replace(/[\u00a0\u202f]/g,' ')}
export function formatTaxRate(value:number):string {return `${new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value).replace(/[\u00a0\u202f]/g,' ')} %`}

export function formatDate(dateString: string): string {
  try {
    const civil = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
    if (civil) return `${civil[3]}/${civil[2]}/${civil[1]}`;
    const date = parseApiInstant(dateString);
    if (!date) return dateString;
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit", month: "2-digit", year: "numeric", timeZone: BUSINESS_TIME_ZONE,
    }).format(date);
  } catch {
    return dateString;
  }
}

export function formatDateTime(dateString: string): string {
  try {
    const date = parseApiInstant(dateString);
    if(!date)return dateString;
    const parts = new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      timeZone: BUSINESS_TIME_ZONE,
    }).formatToParts(date);
    const part = (type: string) => parts.find(value => value.type === type)?.value ?? "";
    return `${part("day")}/${part("month")}/${part("year")} à ${part("hour")}:${part("minute")}`;
  } catch {
    return dateString;
  }
}

/** Formats a MySQL civil date-time without applying the browser or UTC offset. */
export function formatBusinessLocalDateTime(value:string):string{
  const match=value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if(!match)return value;
  const[,year,month,day,hour,minute]=match;
  return `${day}/${month}/${year} à ${hour}:${minute}`;
}
