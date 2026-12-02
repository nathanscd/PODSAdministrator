export function normalizeText(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function normalizeUrl(value = '') {
  if (!value) return '';
  try {
    const url = new URL(value, 'https://www.gov.br');
    url.hash = '';
    url.search = '';
    return url.toString();
  } catch {
    return String(value).trim();
  }
}

export function titleSimilarity(a, b) {
  const left = normalizeText(a).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean);
  const right = normalizeText(b).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean);
  if (!left.length || !right.length) return 0;
  const rightSet = new Set(right);
  const intersection = left.filter((word) => rightSet.has(word)).length;
  return intersection / Math.max(left.length, right.length);
}

export function classification(record) {
  const text = normalizeText(`${record.title || ''} ${record.description || ''}`);
  const keywordGroups = {
    'Medição inteligente': ['medidor inteligente', 'medicao inteligente', 'smart meter', 'ami', 'amr'],
    'Distribuição': ['distribuicao', 'distribuidora', 'consumo de energia', 'tarifa'],
    'Regulação': ['aneel', 'regulacao', 'resolucao normativa', 'consulta publica'],
    'Licitações': ['licitacao', 'pregao', 'concorrencia', 'edital', 'contratacao'],
    'Tecnologia': ['smart grid', 'telemedicao', 'concentrador', 'mdm', 'comunicacao'],
    'Geração': ['geracao', 'usina', 'hidreletrica', 'eolica', 'solar'],
    'Transmissão': ['transmissao', 'linha de transmissao', 'subestacao'],
  };

  const categoryHits = [];
  let score = 0;
  for (const [category, keywords] of Object.entries(keywordGroups)) {
    for (const keyword of keywords) {
      if (text.includes(normalizeText(keyword))) {
        categoryHits.push(category);
        score += 12;
        break;
      }
    }
  }

  const companyNames = ['eletra', 'nansen', 'landis gyr', 'landis+gyr', 'itron', 'weg', 'sagemcom'];
  const companyMentions = companyNames.filter((name) => text.includes(normalizeText(name)));
  for (const name of companyMentions) score += name === 'eletra' ? 30 : 15;

  const uniqueHits = [...new Set(categoryHits)];
  const category = text.includes('licitacao') || text.includes('pregao') || text.includes('edital')
    ? 'Licitações'
    : uniqueHits[0] || 'Energia';

  return {
    category,
    keywords: [...new Set(categoryHits)],
    company_mentions: companyMentions,
    relevance_score: Math.min(score, 100),
  };
}
