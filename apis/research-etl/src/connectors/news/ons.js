import { fetchWithRetry, decodeHtml } from '../../services/httpService.js';

export async function collectOnsNews() {
  const response = await fetchWithRetry('https://www.ons.org.br/paginas/imprensa/noticias', {
    headers: { 'User-Agent': 'PODSAdministrator/1.0', Accept: 'text/html,*/*' },
  }, 2);
  const html = await response.text();
  const records = [];
  const seen = new Set();
  const pattern = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = pattern.exec(html)) !== null) {
    const title = decodeHtml(match[2]);
    if (!title || title.length < 20 || seen.has(match[1])) continue;
    if (!/notic|imprens/i.test(`${match[1]} ${title}`)) continue;
    seen.add(match[1]);
    records.push({
      id_external: new URL(match[1], 'https://www.ons.org.br').toString(),
      source: 'ONS', source_type: 'news', title, description: '',
      original_url: new URL(match[1], 'https://www.ons.org.br').toString(),
      published_at: null, collected_at: new Date().toISOString(), raw_data: { html_fragment: match[0].slice(0, 1000) },
    });
  }
  return records;
}
