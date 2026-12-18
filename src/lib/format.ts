import type { TempUnit, TimeFormat } from '@/types/settings';

export const NA = 'N/A';

export function formatNumber(value: number, decimals: number): string {
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/* ---- Temperature: conversion affects presentation only; stored values stay in °C. ---- */

export function toDisplayTemp(celsius: number, unit: TempUnit): number {
  return unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
}

/** Convert a temperature *difference* (no +32 offset). */
export function toDisplayTempDelta(deltaCelsius: number, unit: TempUnit): number {
  return unit === 'F' ? (deltaCelsius * 9) / 5 : deltaCelsius;
}

export function tempUnitLabel(unit: TempUnit): string {
  return unit === 'F' ? '°F' : '°C';
}

/* ---- Durations and ages ---- */

/** 93784000 -> "1d 2h 3m 4s" */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d}d`);
  if (d || h) parts.push(`${h}h`);
  if (d || h || m) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

/** Short "time since" text such as "12 s ago" or "3 min ago". */
export function formatAge(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s} s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min ago`;
  return `${Math.floor(h / 24)} d ago`;
}

/* ---- Dates (always rendered in the viewer's local time zone) ---- */

function hourOptions(fmt: TimeFormat): Intl.DateTimeFormatOptions {
  return fmt === '12h' ? { hour12: true } : { hour12: false, hourCycle: 'h23' };
}

export function formatDateTime(ms: number, fmt: TimeFormat, withSeconds = true): string {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    ...hourOptions(fmt),
  }).format(new Date(ms));
}

export function formatClock(ms: number, fmt: TimeFormat, withSeconds = false): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    ...hourOptions(fmt),
  }).format(new Date(ms));
}

export function localTimeZoneName(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time';
  } catch {
    return 'local time';
  }
}
