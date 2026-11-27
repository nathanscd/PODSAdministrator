import React from 'react';
import { Badge } from '../../ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/table';

export type PDFTableColumn<T> = {
  key: string;
  header: string;
  className?: string;
  cell: (row: T) => React.ReactNode;
};

export function PDFDataTable<T>({
  columns,
  rows,
  empty = 'No data available.',
  rowKey,
  compact = false,
}: {
  columns: PDFTableColumn<T>[];
  rows: T[];
  empty?: string;
  rowKey: (row: T, index: number) => string;
  compact?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-[var(--muted)]/40 hover:bg-[var(--muted)]/40">
            {columns.map((col) => (
              <TableHead key={col.key} className={`text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)] ${compact ? 'h-9 px-3' : 'h-10 px-4'} ${col.className || ''}`}>
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? rows.map((row, i) => (
            <TableRow key={rowKey(row, i)} className="border-[var(--border)]">
              {columns.map((col) => (
                <TableCell key={col.key} className={`${compact ? 'px-3 py-2 text-[10px]' : 'px-4 py-2.5 text-[11px]'} text-[var(--foreground)] ${col.className || ''}`}>
                  {col.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          )) : (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-20 text-center text-[11px] text-[var(--muted-foreground)]">{empty}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export const StatusPill = ({ win, label }: { win: boolean; label: string }) => (
  <Badge variant="outline" className={win ? 'rounded-full border-[var(--chart-3)]/25 bg-[var(--chart-3)]/10 text-[var(--chart-3)] text-[9px] px-2' : 'rounded-full border-[var(--destructive)]/25 bg-[var(--destructive)]/10 text-[var(--destructive)] text-[9px] px-2'}>
    {label}
  </Badge>
);
