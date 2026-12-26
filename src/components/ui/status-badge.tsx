import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock, ShieldCheck, FileEdit } from 'lucide-react';

type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  success: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  warning: 'bg-amber-100 text-amber-950 border-amber-300',
  danger: 'bg-red-100 text-red-900 border-red-200',
  info: 'bg-sky-100 text-sky-900 border-sky-200',
  neutral: 'bg-slate-100 text-slate-800 border-slate-200',
};

const TONE_ICON: Record<BadgeTone, React.ReactNode> = {
  success: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  warning: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  danger: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  info: <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  neutral: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
};

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE_STYLES[tone]}`}
    >
      {TONE_ICON[tone]}
      <span>{label}</span>
    </span>
  );
}

export function verdictToTone(verdict: string): BadgeTone {
  switch (verdict) {
    case 'approved':
      return 'success';
    case 'approved_with_observations':
      return 'warning';
    case 'rejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function sampleStatusToTone(status: string): BadgeTone {
  switch (status) {
    case 'certified':
      return 'success';
    case 'pending_review':
      return 'warning';
    case 'testing':
      return 'info';
    case 'sampled':
      return 'info';
    default:
      return 'neutral';
  }
}

export function rncSeverityToTone(severity: string): BadgeTone {
  switch (severity) {
    case 'critical':
    case 'high':
      return 'danger';
    case 'medium':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function DraftIcon() {
  return <FileEdit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}
