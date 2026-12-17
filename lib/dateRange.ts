export type DateRangePreset = '24h' | 'lastMonth' | 'thisMonth' | '90d' | 'lastYear' | 'thisYear' | 'custom';

export type DateRangeResult = { start: Date; end: Date; label: string; error?: string };

export function resolveDateRange(preset: DateRangePreset, from = '', to = '', now = new Date()): DateRangeResult {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  let start: Date;
  let end: Date;
  let label: string;

  if (preset === '24h') {
    end = cutoff;
    start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    label = 'Last 24 hours (available data)';
  } else if (preset === 'lastMonth') {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, -1);
    label = 'Last calendar month';
  } else if (preset === 'thisMonth') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = now;
    label = 'This month';
  } else if (preset === '90d') {
    end = now;
    start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    label = 'Last 90 days';
  } else if (preset === 'lastYear') {
    start = new Date(now.getFullYear() - 1, 0, 1);
    end = new Date(now.getFullYear(), 0, 1, 0, 0, 0, -1);
    label = 'Last calendar year';
  } else if (preset === 'thisYear') {
    start = new Date(now.getFullYear(), 0, 1);
    end = now;
    label = 'This year';
  } else {
    if (!from || !to) return { start: now, end: now, label: 'Custom date range', error: 'Choose both a start date and an end date.' };
    start = new Date(`${from}T00:00:00`);
    end = new Date(`${to}T23:59:59.999`);
    label = `${from} to ${to}`;
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      return { start, end, label, error: 'The start date must be on or before the end date.' };
    }
  }

  if (end > cutoff) end = cutoff;
  if (start > end) return { start, end, label, error: 'No complete data is available for this range yet. Choose an earlier end date.' };
  return { start, end, label };
}

export function readCount(value: any): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = readCount(item);
      if (found !== null) return found;
    }
  }
  if (!value || typeof value !== 'object') return null;
  for (const key of ['count', 'total', 'execution_count', 'executions_count', 'workflow_execution_count', 'total_executions', 'workflow_executions']) {
    const candidate = value[key];
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate;
    if (typeof candidate === 'string' && candidate.trim() && Number.isFinite(Number(candidate))) return Number(candidate);
    if (candidate && typeof candidate === 'object') {
      const nestedCount = readCount(candidate);
      if (nestedCount !== null) return nestedCount;
    }
  }
  for (const key of ['data', 'stats', 'result']) {
    const found = readCount(value[key]);
    if (found !== null) return found;
  }
  return null;
}
