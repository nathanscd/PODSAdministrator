import React from 'react';

export const PDFPage = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div
    className={`pdf-page w-[210mm] h-[297mm] p-[15mm] box-border bg-[var(--background)] text-[var(--foreground)] font-sans flex flex-col overflow-hidden relative mb-10 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.2)] mx-auto last:mb-0 print:mb-0 print:shadow-none ${className}`}
  >
    <div className="flex-1 flex flex-col min-h-0 relative z-10">{children}</div>
    <div className="h-[10mm] border-t border-[var(--border)] flex justify-between items-center text-[8px] font-semibold tracking-[0.14em] uppercase text-[var(--muted-foreground)] pt-3 mt-6 shrink-0">
      <div className="flex items-center gap-3">
        <img src="/Logo-Hexing.png" alt="Hexing" className="h-3 w-auto opacity-50 grayscale" />
        <span>AMI Solutions · Technical Report</span>
      </div>
      <span>Confidential</span>
    </div>
  </div>
);

export const PDFSectionHeader = ({
  index,
  title,
  subtitle,
  icon: Icon,
}: {
  index: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
}) => (
  <div className="flex items-end justify-between border-b border-[var(--border)] pb-5 mb-8">
    <div className="flex items-center gap-4">
      <div className="size-12 rounded-2xl bg-[var(--foreground)] text-[var(--background)] flex items-center justify-center shadow-sm">
        <Icon size={22} />
      </div>
      <div>
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase text-[var(--muted-foreground)] m-0">{index}</p>
        <h2 className="text-[28px] font-semibold tracking-tight text-[var(--foreground)] m-0 leading-tight">{title}</h2>
        <p className="text-[11px] text-[var(--muted-foreground)] m-0 mt-1">{subtitle}</p>
      </div>
    </div>
  </div>
);

export const PDFKpi = ({ label, value, hint }: { label: string; value: string | number; hint?: string }) => (
  <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
    <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0">{label}</p>
    <p className="text-[28px] font-semibold tracking-tight text-[var(--foreground)] m-0 mt-1 leading-none">{value}</p>
    {hint ? <p className="text-[10px] text-[var(--muted-foreground)] m-0 mt-2">{hint}</p> : null}
  </div>
);
