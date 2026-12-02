import { collectGovBrNews, aneelNewsConfig, mmeNewsConfig, epeNewsConfig } from '../connectors/news/govBrNews.js';
import { collectOnsNews } from '../connectors/news/ons.js';
import { collectCceeNews } from '../connectors/news/ccee.js';
import { collectRssNews } from '../connectors/news/rssNews.js';
import { collectPncpTender } from '../connectors/procurement/pncp.js';
import { collectComprasGov } from '../connectors/procurement/comprasGov.js';
import { classification, normalizeText } from './normalizationService.js';
import { deduplicate } from './deduplicationService.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();

const ELETRA_OPPORTUNITY_TERMS = [
  'medidor eletronico',
  'medidor inteligente',
  'medidor de energia',
  'medidores monofasicos',
  'medidores trifasicos',
  'telemedicao',
  'telemedição',
  'smart meter',
  'smart grid',
  'concentrador',
  'leitura remota',
  'sistema de medicao',
  'sistema de medição',
  'infraestrutura de comunicacao para medicao',
  'infraestrutura de comunicação para medição',
  'gestao de dados de medicao',
  'gestão de dados de medição',
  'equipamento de medicao',
  'equipamento de medição',
  'relogio medidor',
  'relógio medidor',
  'gestao de demanda',
  'gestão de demanda',
  'leitor remoto',
  'modulo de comunicacao',
  'módulo de comunicação',
];

const ELETRA_EXACT_TERMS = ['ami', 'amr', 'mdm'];

const UNRELATED_TENDER_TERMS = [
  'limpeza', 'vigilancia', 'seguranca privada', 'manutencao predial',
  'jardinagem', 'cozinha', 'alimentacao', 'catering', 'transporte de passageiros',
  'locacao de veiculos', 'locação de veículos', 'medicina', 'laboratorio clinico',
  'lavanderia', 'merenda', 'cesta basica', 'uniformes', 'fardamento',
];

function getCached(key) {
  const entry = cache.get(key);
  if (!entry || Date.now() - entry.at > CACHE_TTL_MS) return null;
  return entry.value;
}

function setCached(key, value) {
  cache.set(key, { at: Date.now(), value });
}

function matchesQuery(record, query) {
  if (!query) return true;
  const terms = normalizeText(query).split(/\s+/).filter((term) => term.length >= 3);
  if (!terms.length) return true;
  const text = normalizeText([
    record.title,
    record.description,
    record.source,
    ...(record.keywords || []),
    ...(record.company_mentions || []),
  ].join(' '));
  return terms.some((term) => text.includes(term));
}

function isEletraOpportunity(record) {
  const text = normalizeText([
    record.title,
    record.description,
    ...(record.keywords || []),
    ...(record.company_mentions || []),
  ].join(' '));

  if (UNRELATED_TENDER_TERMS.some((term) => text.includes(normalizeText(term)))) return false;

  if (ELETRA_OPPORTUNITY_TERMS.some((term) => text.includes(normalizeText(term)))) return true;
  return ELETRA_EXACT_TERMS.some((term) => new RegExp(`\\b${term}\\b`).test(text));
}

function filterRecords(records, { query = '', source = '', category = '' } = {}) {
  return records.filter((record) => {
    if (source && normalizeText(record.source) !== normalizeText(source)) return false;
    if (category && normalizeText(record.category || '') !== normalizeText(category)) return false;
    return matchesQuery(record, query);
  });
}

function paginate(records, { page = 1, pageSize = 12 } = {}) {
  const safePageSize = Math.min(Math.max(Number(pageSize) || 12, 1), 50);
  const safePage = Math.max(Number(page) || 1, 1);
  const start = (safePage - 1) * safePageSize;
  return {
    items: records.slice(start, start + safePageSize),
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      total: records.length,
      totalPages: Math.max(1, Math.ceil(records.length / safePageSize)),
      hasMore: start + safePageSize < records.length,
    },
  };
}

function sortRecords(records, sort = 'relevance') {
  const sorted = [...records];
  if (sort === 'recent') {
    return sorted.sort((left, right) =>
      String(right.published_at || right.collected_at || '').localeCompare(String(left.published_at || left.collected_at || '')));
  }
  return sorted.sort((left, right) => (right.relevance_score || 0) - (left.relevance_score || 0));
}

function enrichAndNormalize(records, query = '') {
  const terms = normalizeText(query).split(/\s+/).filter((term) => term.length >= 3);
  return records.map((record) => {
    const meta = classification(record);
    const text = normalizeText(`${record.title || ''} ${record.description || ''}`);
    const queryBonus = terms.length
      ? Math.min(terms.reduce((total, term) => total + (text.includes(term) ? 25 : 0), 0), 50)
      : 0;
    return {
      id_external: record.id_external || null,
      source: record.source,
      source_type: record.source_type,
      title: record.title || '',
      description: record.description || '',
      original_url: record.original_url || '',
      published_at: record.published_at || null,
      collected_at: record.collected_at || new Date().toISOString(),
      category: record.category || meta.category,
      keywords: record.keywords?.length ? record.keywords : meta.keywords,
      company_mentions: record.company_mentions || meta.company_mentions,
      relevance_score: record.relevance_score ?? Math.min(meta.relevance_score + queryBonus, 100),
      status: record.status || 'coletada',
      raw_data: record.raw_data || {},
    };
  });
}

async function collectProcurementRaw({ query = '' } = {}) {
  const cacheKey = `procurement:${normalizeText(query)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const sourceStatus = [];
  const records = [];

  await Promise.all([
    (async () => {
      try {
        const items = await collectPncpTender({ query });
        records.push(...items);
        sourceStatus.push({ source: 'PNCP', status: items.length ? 'success' : 'no_results', count: items.length });
      } catch (error) {
        sourceStatus.push({ source: 'PNCP', status: 'error', count: 0, error: error.message });
      }
    })(),
    (async () => {
      try {
        const items = await collectComprasGov(query);
        records.push(...items);
        sourceStatus.push({ source: 'Compras.gov', status: items.length ? 'success' : 'no_results', count: items.length });
      } catch (error) {
        sourceStatus.push({ source: 'Compras.gov', status: 'error', count: 0, error: error.message });
      }
    })(),
  ]);

  const normalized = enrichAndNormalize(records, query);
  const deduplicated = deduplicate(normalized);
  const result = {
    status: deduplicated.length ? 'completed' : (sourceStatus.some((item) => item.status === 'error') ? 'no_sources_available' : 'completed_no_results'),
    records: deduplicated,
    source_status: sourceStatus,
  };
  setCached(cacheKey, result);
  return result;
}

export async function extractProcurement({
  query = '',
  page = 1,
  pageSize = 12,
  state = '',
  source = '',
  sort = 'relevance',
  minRelevance = 0,
} = {}) {
  const base = await collectProcurementRaw({ query });
  const eletraOpportunities = base.records.filter(isEletraOpportunity);
  const filtered = sortRecords(filterRecords(eletraOpportunities, { query, source }).filter((record) => {
    if (minRelevance > 0 && (record.relevance_score || 0) < minRelevance) return false;
    if (!state) return true;
    const uf = String(record.raw_data?.ufNome || record.raw_data?.uf || record.raw_data?.unidadeFederativa || '').toUpperCase();
    return uf === state.toUpperCase();
  }), sort);
  const { items, pagination } = paginate(filtered, { page, pageSize });
  return {
    status: base.status,
    records: items,
    total: pagination.total,
    pagination,
    source_status: base.source_status,
  };
}

async function extractAllRaw({ query = '', includeTender = false } = {}) {
  const cacheKey = `news:${normalizeText(query)}:${includeTender ? '1' : '0'}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const sources = [
    { name: 'ANEEL', run: () => collectGovBrNews(aneelNewsConfig) },
    { name: 'MME', run: () => collectGovBrNews(mmeNewsConfig) },
    { name: 'ONS', run: collectOnsNews },
    { name: 'CCEE', run: collectCceeNews },
    { name: 'EPE', run: () => collectGovBrNews(epeNewsConfig) },
    { name: 'CanalEnergia', run: () => collectRssNews({ name: 'CanalEnergia', url: 'https://www.canalenergia.com.br/feed' }) },
    { name: 'MegaWhat', run: () => collectRssNews({ name: 'MegaWhat', url: 'https://megawhat.energy/feed' }) },
  ];
  if (includeTender) sources.push({ name: 'PNCP', run: () => collectPncpTender({ query }) });

  const records = [];
  const sourceStatus = [];

  await Promise.all(sources.map(async (source) => {
    try {
      const items = await source.run();
      records.push(...items);
      sourceStatus.push({ source: source.name, status: items.length ? 'success' : 'no_results', count: items.length });
    } catch (error) {
      sourceStatus.push({ source: source.name, status: 'error', count: 0, error: error.message });
    }
  }));

  const normalized = enrichAndNormalize(records, query);
  const deduplicated = deduplicate(normalized);
  const successCount = sourceStatus.filter((item) => item.status === 'success').length;
  const result = {
    status: deduplicated.length
      ? (successCount === sourceStatus.length ? 'completed' : 'partially_completed')
      : (successCount === 0 && sourceStatus.every((item) => item.status === 'error') ? 'no_sources_available' : 'completed_no_results'),
    records: deduplicated,
    source_status: sourceStatus,
  };
  setCached(cacheKey, result);
  return result;
}

export async function extractAll({
  query = '',
  includeTender = false,
  page = 1,
  pageSize = 12,
  source = '',
  category = '',
  sort = 'relevance',
  minRelevance = 0,
} = {}) {
  const base = await extractAllRaw({ query, includeTender });
  const filtered = sortRecords(filterRecords(base.records, { query, source, category }), sort)
    .filter((record) => (record.relevance_score || 0) >= minRelevance);
  const { items, pagination } = paginate(filtered, { page, pageSize });
  return {
    status: base.status,
    records: items,
    total: pagination.total,
    pagination,
    source_status: base.source_status,
  };
}
