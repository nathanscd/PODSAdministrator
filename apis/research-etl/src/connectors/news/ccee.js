import { fetchWithRetry, decodeHtml } from '../../services/httpService.js';

export async function collectCceeNews() {
  const response = await fetchWithRetry('https://www.ccee.org.br/web/guest/sala-de-imprensa', {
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
    if (!/(?:\/\/-\/|\/\-\/|sala-de-imprensa|noticia)/i.test(match[1])) continue;
    if (/pular|busca em todo|menu|acessibilidade|conteudo/i.test(title)) continue;
    seen.add(match[1]);
    let originalUrl;
    try { originalUrl = new URL(match[1], 'https://www.ccee.org.br').toString(); } catch { continue; }
    records.push({
      id_external: originalUrl,
      source: 'CCEE', source_type: 'news', title, description: '',
      original_url: originalUrl, published_at: null,
      collected_at: new Date().toISOString(), raw_data: { html_fragment: match[0].slice(0, 1000) },
    });
  }
  return records;
}
