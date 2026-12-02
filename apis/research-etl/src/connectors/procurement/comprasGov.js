import { fetchWithRetry } from '../../services/httpService.js';

export async function collectComprasGov(query = '') {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 365);
  const formatDate = (date) => date.toISOString().slice(0, 10);
  const params = new URLSearchParams({
    pagina: '1',
    tamanhoPagina: '100',
    dataPublicacaoPncpInicial: formatDate(start),
    dataPublicacaoPncpFinal: formatDate(today),
    codigoModalidade: '5',
  });
  const url = `https://dadosabertos.compras.gov.br/modulo-contratacoes/1_consultarContratacoes_PNCP_14133?${params.toString()}`;
  const response = await fetchWithRetry(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'PODSAdministrator/1.0' },
  }, 1);
  const data = await response.json();
  const rows = Array.isArray(data) ? data : (data.data || data.resultado || data.items || []);
  const normalizedQuery = String(query).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const terms = normalizedQuery.split(/\s+/).filter((term) => term.length >= 3);

  return rows.map((item) => {
    const description = String(item.objeto || item.objetoCompra || item.descricao || '');
    const organ = String(item.nomeOrgao || item.orgaoEntidade?.razaoSocial || item.orgao || 'Órgão não informado');
    const text = `${description} ${organ}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (terms.length && !terms.some((term) => text.includes(term))) return null;

    const control = item.numeroControlePNCP || item.id || item.numeroCompra || null;
    return {
      id_external: control,
      source: 'Compras.gov',
      source_type: 'procurement',
      title: description.slice(0, 220) || 'Contratação pública',
      description,
      original_url: control
        ? `https://pncp.gov.br/app/editais/${encodeURIComponent(control)}`
        : 'https://www.gov.br/compras/pt-br',
      published_at: item.dataPublicacaoPncp || item.dataPublicacao || null,
      collected_at: new Date().toISOString(),
      category: 'Licitações',
      keywords: terms,
      status: item.situacaoCompraNome || item.situacao || 'publicada',
      raw_data: item,
    };
  }).filter(Boolean);
}
