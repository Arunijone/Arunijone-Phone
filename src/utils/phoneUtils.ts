import {ContactSummary} from '../types';

const T9_MAP: Record<string, string> = {
  a: '2', b: '2', c: '2',
  d: '3', e: '3', f: '3',
  g: '4', h: '4', i: '4',
  j: '5', k: '5', l: '5',
  m: '6', n: '6', o: '6',
  p: '7', q: '7', r: '7', s: '7',
  t: '8', u: '8', v: '8',
  w: '9', x: '9', y: '9', z: '9',
};

export function foldAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function toT9(text: string): string {
  const folded = foldAccents(text);
  let out = '';
  for (let i = 0; i < folded.length; i++) {
    const ch = folded[i];
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (T9_MAP[ch]) {
      out += T9_MAP[ch];
    } else {
      out += '1';
    }
  }
  return out;
}

export interface DialSuggestion {
  contact: ContactSummary;
  number: string;
}

export function suggestContacts(
  input: string,
  contacts: ContactSummary[],
): DialSuggestion[] {
  const digits = input.replace(/\D/g, '');
  if (!digits) {
    return [];
  }
  const byName: DialSuggestion[] = [];
  const byNumber: DialSuggestion[] = [];

  for (const c of contacts) {
    if (!c.numbers.length) {
      continue;
    }
    const words = [c.name, ...c.otherNames]
      .flatMap(n => n.split(/[\s\-.]+/))
      .filter(Boolean);
    if (words.some(w => toT9(w).startsWith(digits))) {
      byName.push({contact: c, number: c.numbers[0]});
    } else {
      const matchNum = c.numbers.find(n => n.replace(/\D/g, '').includes(digits));
      if (matchNum) {
        byNumber.push({contact: c, number: matchNum});
      }
    }
  }

  const seen = new Set<string>();
  const result: DialSuggestion[] = [];
  for (const item of [...byName, ...byNumber]) {
    if (!seen.has(item.contact.id)) {
      seen.add(item.contact.id);
      result.push(item);
      if (result.length >= 3) {
        break;
      }
    }
  }
  return result;
}

export function extractDialable(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ((ch >= '0' && ch <= '9') || ch === '*' || ch === '#' || ch === ',' || ch === ';') {
      out += ch;
    } else if (ch === '+' && out.length === 0) {
      out += ch;
    }
  }
  return out;
}

export function normalizePhoneDigits(num: string): string {
  return num.replace(/\D/g, '');
}

export function samePhone(a: string, b: string): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (!da || !db) {
    return false;
  }
  if (da === db) {
    return true;
  }
  const minLen = Math.min(da.length, db.length);
  return minLen >= 7 && (da.endsWith(db) || db.endsWith(da));
}

export function isCommercialNumber(num: string): boolean {
  const digits = normalizePhoneDigits(num);
  const national = digits.startsWith('34') && digits.length === 11 ? digits.slice(2) : digits;
  return national.length === 9 && national.startsWith('400');
}

export function formatDayHeader(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  if (startOfDate === startOfToday) {
    return 'Today';
  }
  if (startOfDate === startOfYesterday) {
    return 'Yesterday';
  }
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export function formatCallTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin >= 0 && diffMin < 1) {
    return 'Just now';
  }
  if (diffMin >= 1 && diffMin < 60) {
    return `${diffMin} min ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr >= 1 && diffHr < 6) {
    return `${diffHr} hr ago`;
  }
  return formatCallTime(timestamp);
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) {
    return '0s';
  }
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
