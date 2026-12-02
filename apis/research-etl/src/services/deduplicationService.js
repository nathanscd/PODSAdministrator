import { normalizeUrl, titleSimilarity } from './normalizationService.js';

export function deduplicate(records) {
  const result = [];
  const externalIds = new Set();
  const urls = new Set();

  for (const record of records) {
    const url = normalizeUrl(record.original_url);
    const externalId = record.id_external ? String(record.id_external) : '';
    const duplicateId = externalId && externalIds.has(externalId);
    const duplicateUrl = url && urls.has(url);
    const duplicateTitle = result.some((existing) =>
      existing.source === record.source && titleSimilarity(existing.title, record.title) >= 0.82,
    );

    if (duplicateId || duplicateUrl || duplicateTitle) continue;
    if (externalId) externalIds.add(externalId);
    if (url) urls.add(url);
    result.push({ ...record, original_url: url || record.original_url });
  }
  return result;
}
