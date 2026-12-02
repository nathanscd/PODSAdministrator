import { fetchWithRetry, decodeHtml } from '../../services/httpService.js';

export async function collectRssNews({ name, url }) {
  const response = await fetchWithRetry(url, {
    headers: { 'User-Agent': 'PODSAdministrator/1.0', Accept: 'application/rss+xml, application/xml, text/xml, */*' },
  }, 1);
  const xml = await response.text();
  const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];

  return items.slice(0, 30).map((item) => {
    const title = decodeHtml(item.match(/<(?:title)[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
    const description = decodeHtml(item.match(/<(?:description|summary)[^>]*>([\s\S]*?)<\/\w+>/i)?.[1] || '');
    const link = (item.match(/<link[^>]+href=["']([^"']+)/i)?.[1]
      || item.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1]
      || item.match(/<guid[^>]*>([\s\S]*?)<\/guid>/i)?.[1]
      || '').trim();
    const date = item.match(/<(?:pubDate|published|updated)[^>]*>([\s\S]*?)<\/[^>]+>/i)?.[1]?.trim() || null;
    const image = item.match(/<(?:media:thumbnail|media:content)[^>]+url=["']([^"']+)/i)?.[1]
      || item.match(/<enclosure[^>]+url=["']([^"']+)/i)?.[1]
      || item.match(/<image[^>]*>([\s\S]*?)<\/image>/i)?.[1]?.match(/<url[^>]*>([\s\S]*?)<\/url>/i)?.[1]
      || '';

    if (!title || !link) return null;
    return {
      id_external: link,
      source: name,
      source_type: 'news',
      title,
      description,
      original_url: link,
      published_at: date,
      collected_at: new Date().toISOString(),
      raw_data: { rss_item: item.slice(0, 4000), image },
    };
  }).filter(Boolean);
}
