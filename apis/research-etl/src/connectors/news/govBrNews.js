import { fetchWithRetry, decodeHtml } from '../../services/httpService.js';

function extractGovBrItems(html, source, baseUrl) {
  const records = [];
  const pattern = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  const seen = new Set();

  while ((match = pattern.exec(html)) !== null) {
    const href = match[1];
    const title = decodeHtml(match[2]);
    if (!title || title.length < 20 || seen.has(href)) continue;
    if (!/\/noticias?\//i.test(href) && !/\/imprensa\/noticias/i.test(href)) continue;
    if (/imprensa social|compartilhar|facebook|twitter|linkedin|whatsapp|ver todas|voltar/i.test(title)) continue;

    seen.add(href);
    let originalUrl = href;
    try { originalUrl = new URL(href, baseUrl).toString(); } catch {}
    records.push({
      id_external: originalUrl,
      source,
      source_type: 'news',
      title,
      description: '',
      original_url: originalUrl,
      published_at: null,
      collected_at: new Date().toISOString(),
      raw_data: { html_fragment: match[0].slice(0, 1000) },
    });
  }
  return records;
}

export async function collectGovBrNews(config) {
  const response = await fetchWithRetry(config.url, {
    headers: { 'User-Agent': 'PODSAdministrator/1.0', Accept: 'text/html,*/*' },
  }, 2);
  const html = await response.text();
  return extractGovBrItems(html, config.source, config.url);
}

export const aneelNewsConfig = { source: 'ANEEL', url: 'https://www.gov.br/aneel/pt-br/assuntos/noticias' };
export const mmeNewsConfig = { source: 'MME', url: 'https://www.gov.br/mme/pt-br/assuntos/noticias' };
export const epeNewsConfig = { source: 'EPE', url: 'https://www.epe.gov.br/pt/imprensa/noticias' };
