import { fetchWithRetry } from '../../services/httpService.js';

function formatPncpDate(date) {
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}

export async function collectPncpTender({ query = '', days = 180, pages = 3 } = {}) {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - days);
  const pageSize = 100;
  const baseUrl = `https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao?dataInicial=${formatPncpDate(start)}&dataFinal=${formatPncpDate(today)}&codigoModalidadeContratacao=&uf=&codigoMunicipio=&cnpj=&codigoUnidade=&tamanhoPagina=${pageSize}`;

  const responses = await Promise.all(
    Array.from({ length: pages }, (_, index) =>
      fetchWithRetry(`${baseUrl}&pagina=${index + 1}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'PODSAdministrator/1.0',
        },
      }, 1).catch(() => null),
    ),
  );

  const parsedItems = await Promise.all(responses.map(async (response) => {
    if (!response) return [];
    try {
      const data = await response.json();
      return Array.isArray(data) ? data : (data.data || data.items || []);
    } catch {
      return [];
    }
  }));
  const allItems = parsedItems.flat();
  const needle = String(query).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  return allItems.map((item) => {
    const description = String(item.objetoCompra || item.objeto || item.descricao || '');
    const organ = String(item.nomeOrgao || item.orgaoEntidade?.razaoSocial || 'Órgão não informado');
    const control = item.numeroControlePNCP || item.numeroControle || item.id || null;
    const originalUrl = control
      ? `https://pncp.gov.br/app/editais/${encodeURIComponent(control)}`
      : 'https://pncp.gov.br/';

    return {
      id_external: control,
      source: 'PNCP',
      source_type: 'procurement',
      title: description.slice(0, 220) || 'Licitação pública',
      description,
      original_url: originalUrl,
      published_at: item.dataPublicacaoPncp || item.dataPublicacao || null,
      collected_at: new Date().toISOString(),
      category: 'Licitações',
      keywords: needle ? needle.split(/\s+/).filter(Boolean) : [],
      status: item.situacaoCompraNome || item.situacao || 'publicada',
      raw_data: item,
    };
  });
}
