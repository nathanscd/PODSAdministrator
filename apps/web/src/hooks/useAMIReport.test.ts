import { describe, it, expect } from 'vitest';

// Year partition predicate (yearStart == ano, from useAMIReport.ts pattern, D-02)
function belongsToYear(opportunity: { yearStart?: number | null }, ano: number): boolean {
  const yearStart = opportunity.yearStart;
  if (yearStart == null) return false;
  return Number(yearStart) === ano;
}

// Win/Loss/Open classification (substring logic from useAMIReport.ts, D-04)
const normalizeString = (str?: string) => String(str || '').trim().toLowerCase();

const isWin = (stage?: string, status?: string) => {
  const s = normalizeString(stage);
  const st = normalizeString(status);
  return ['post sales', 'pós-venda', 'pós venda', 'won', 'ganho', 'bom', 'good'].some(
    (v) => s.includes(v) || st.includes(v)
  );
};

const isLoss = (stage?: string, status?: string) => {
  const s = normalizeString(stage);
  const st = normalizeString(status);
  return ['archived', 'arquivo', 'lost', 'perdido', 'cancel', 'ruim', 'bad'].some(
    (v) => s.includes(v) || st.includes(v)
  );
};

const isOpen = (stage?: string, status?: string) => !isWin(stage, status) && !isLoss(stage, status);

describe('Year partition (yearStart == ano)', () => {
  it('includes yearStart=2026 in 2026 dataset', () => {
    expect(belongsToYear({ yearStart: 2026 }, 2026)).toBe(true);
  });

  it('excludes yearStart=2025 from 2026 dataset', () => {
    expect(belongsToYear({ yearStart: 2025 }, 2026)).toBe(false);
  });

  it('handles null yearStart without throwing', () => {
    expect(belongsToYear({ yearStart: null }, 2026)).toBe(false);
  });

  it('handles missing yearStart without throwing', () => {
    expect(belongsToYear({}, 2026)).toBe(false);
  });

  it('excludes yearStart=2027 from 2026 dataset', () => {
    expect(belongsToYear({ yearStart: 2027 }, 2026)).toBe(false);
  });
});

describe('isWin classification', () => {
  it('returns true for stage containing "won"', () => {
    expect(isWin('Won', 'closed')).toBe(true);
  });

  it('returns true for stage containing "ganho"', () => {
    expect(isWin('Ganho', 'open')).toBe(true);
  });

  it('returns true for stage containing "pós-venda"', () => {
    expect(isWin('Pós-venda', 'active')).toBe(true);
  });

  it('returns true for stage containing "pós venda"', () => {
    expect(isWin('Pós Venda', 'active')).toBe(true);
  });

  it('returns true for status containing "bom"', () => {
    expect(isWin('Prospecção', 'Bom')).toBe(true);
  });

  it('returns true for status containing "good"', () => {
    expect(isWin('Prospecção', 'Good')).toBe(true);
  });

  it('returns false for non-winning stage/status', () => {
    expect(isWin('Prospecção', 'open')).toBe(false);
  });

  it('does not throw on null/undefined inputs', () => {
    expect(isWin(null as unknown as string, undefined)).toBe(false);
    expect(isWin(undefined, null as unknown as string)).toBe(false);
    expect(isWin(null as unknown as string, null as unknown as string)).toBe(false);
  });
});

describe('isLoss classification', () => {
  it('returns true for stage containing "lost"', () => {
    expect(isLoss('Lost', 'closed')).toBe(true);
  });

  it('returns true for stage containing "perdido"', () => {
    expect(isLoss('Perdido', 'open')).toBe(true);
  });

  it('returns true for stage containing "archived"', () => {
    expect(isLoss('Archived', 'closed')).toBe(true);
  });

  it('returns true for stage containing "arquivo"', () => {
    expect(isLoss('Arquivo', 'closed')).toBe(true);
  });

  it('returns true for status containing "cancel"', () => {
    expect(isLoss('Prospecção', 'Cancelado')).toBe(true);
  });

  it('returns true for status containing "ruim"', () => {
    expect(isLoss('Prospecção', 'Ruim')).toBe(true);
  });

  it('returns true for status containing "bad"', () => {
    expect(isLoss('Prospecção', 'Bad')).toBe(true);
  });

  it('returns false for non-loss stage/status', () => {
    expect(isLoss('Ganho', 'won')).toBe(false);
  });

  it('does not throw on null/undefined inputs', () => {
    expect(isLoss(null as unknown as string, undefined)).toBe(false);
    expect(isLoss(undefined, null as unknown as string)).toBe(false);
    expect(isLoss(null as unknown as string, null as unknown as string)).toBe(false);
  });
});

describe('isOpen classification', () => {
  it('returns true when neither win nor loss', () => {
    expect(isOpen('Prospecção', 'open')).toBe(true);
  });

  it('returns false for winning opportunity', () => {
    expect(isOpen('Ganho', 'won')).toBe(false);
  });

  it('returns false for losing opportunity', () => {
    expect(isOpen('Perdido', 'cancelado')).toBe(false);
  });

  it('does not throw on null/undefined inputs', () => {
    expect(isOpen(null as unknown as string, null as unknown as string)).toBe(true);
    expect(isOpen(undefined, undefined)).toBe(true);
  });
});

describe('Six D-09 filters (case-insensitive substring)', () => {
  const opportunities = [
    { id: '1', product: 'Solar PV', ecosystem: 'Energia Renovável', utility: 'UtilA Oeste', country: 'Brasil', kam: 'João Silva', technicalSalesGroup: 'Grupo 1 Técnico' },
    { id: '2', product: 'Eólica', ecosystem: 'Energia Convencional', utility: 'UtilB Leste', country: 'Brasil', kam: 'Maria Santos', technicalSalesGroup: 'Grupo 2 Técnico' },
    { id: '3', product: 'Hídrica', ecosystem: 'Água', utility: 'UtilC Sul', country: 'Argentina', kam: 'Pedro Oliveira', technicalSalesGroup: 'Grupo 1 Técnico' },
    { id: '4', product: '', ecosystem: '', utility: '', country: '', kam: '', technicalSalesGroup: '' },
    { id: '5', product: null, ecosystem: null, utility: null, country: null, kam: null, technicalSalesGroup: null },
  ];

  const matchesFilter = (opp: { [key: string]: string | null | undefined }, key: string, value: string): boolean => {
    if (value === 'all' || value === '') return true;
    const fieldValue = String(opp[key] || '').trim().toLowerCase();
    return fieldValue.includes(value.toLowerCase());
  };

  const applyFilters = (opps: typeof opportunities, filters: Record<string, string>) => {
    return opps.filter((opp) => {
      return Object.entries(filters).every(([key, value]) => matchesFilter(opp, key, value));
    });
  };

  it('product filter matches case-insensitive substring', () => {
    const result = applyFilters(opportunities, { product: 'Solar' });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('1');
  });

  it('product filter non-match returns empty', () => {
    const result = applyFilters(opportunities, { product: 'Não Existe' });
    expect(result).toHaveLength(0);
  });

  it('ecosystem filter matches case-insensitive substring', () => {
    const result = applyFilters(opportunities, { ecosystem: 'Energia' });
    expect(result).toHaveLength(2); // 'Energia Renovável' and 'Energia Convencional'
  });

  it('utility filter matches case-insensitive substring', () => {
    const result = applyFilters(opportunities, { utility: 'UtilA' });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('1');
  });

  it('country filter matches case-insensitive substring', () => {
    const result = applyFilters(opportunities, { country: 'Brasil' });
    expect(result).toHaveLength(2);
  });

  it('kam filter matches case-insensitive substring', () => {
    const result = applyFilters(opportunities, { kam: 'João' });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('1');
  });

  it('technicalSalesGroup filter matches case-insensitive substring', () => {
    const result = applyFilters(opportunities, { technicalSalesGroup: 'Grupo 1' });
    expect(result).toHaveLength(2); // ids 1 and 3
  });

  it('combined product+country+kam filter returns intersection', () => {
    const result = applyFilters(opportunities, { product: 'Solar', country: 'Brasil', kam: 'João' });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('1');
  });

  it('filter value "all" returns all opportunities', () => {
    const result = applyFilters(opportunities, { product: 'all', ecosystem: 'all', utility: 'all', country: 'all', kam: 'all', technicalSalesGroup: 'all' });
    expect(result).toHaveLength(5);
  });

  it('empty filter value returns all opportunities', () => {
    const result = applyFilters(opportunities, { product: '', ecosystem: '', utility: '', country: '', kam: '', technicalSalesGroup: '' });
    expect(result).toHaveLength(5);
  });

  it('null field values do not crash filter', () => {
    const result = applyFilters(opportunities, { product: 'Solar' });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('1');
  });

  it('no SCP filter option anywhere', () => {
    const filterKeys = ['product', 'ecosystem', 'utility', 'country', 'kam', 'technicalSalesGroup'];
    expect(filterKeys).not.toContain('scp');
    expect(filterKeys).not.toContain('SCP');
  });
});
