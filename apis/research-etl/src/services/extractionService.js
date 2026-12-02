import { collectGovBrNews, aneelNewsConfig, mmeNewsConfig, epeNewsConfig } from '../connectors/news/govBrNews.js';
import { collectOnsNews } from '../connectors/news/ons.js';
import { collectCceeNews } from '../connectors/news/ccee.js';
import { collectRssNews } from '../connectors/news/rssNews.js';
import { collectPncpTender } from '../connectors/procurement/pncp.js';
import { collectComprasGov } from '../connectors/procurement/comprasGov.js';
import { classification } from './normalizationService.js';
import { deduplicate } from './deduplicationService.js';

function enrichAndNormalize(records) {
  return records.map((record) => {
    const meta = classification(record);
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
      relevance_score: record.relevance_score ?? meta.relevance_score,
      status: record.status || 'coletada',
      raw_data: record.raw_data || {},
    };
  });
}

export async function extractProcurement({ query = '' } = {}) {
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

  const normalized = enrichAndNormalize(records);
  const deduplicated = deduplicate(normalized);
  return {
    status: deduplicated.length ? 'completed' : (sourceStatus[0].status === 'error' ? 'no_sources_available' : 'completed_no_results'),
    records: deduplicated,
    source_status: sourceStatus,
  };
}

export async function extractAll({ query = '', includeTender = true } = {}) {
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

  const normalized = enrichAndNormalize(records);
  const deduplicated = deduplicate(normalized);
  const successCount = sourceStatus.filter((item) => item.status === 'success').length;
  return {
    status: deduplicated.length
      ? (successCount === sourceStatus.length ? 'completed' : 'partially_completed')
      : (successCount === 0 && sourceStatus.every((item) => item.status === 'error') ? 'no_sources_available' : 'completed_no_results'),
    records: deduplicated,
    source_status: sourceStatus,
  };
}
