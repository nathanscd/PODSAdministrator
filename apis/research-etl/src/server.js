import "dotenv/config";
import { createHash } from "node:crypto";
import express from "express";
import cors from "cors";
import { extractAll, extractProcurement } from "./services/extractionService.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_, res) => res.json({ status: "ok" }));

function stableId(value) {
  return createHash("sha1").update(String(value)).digest("hex").slice(0, 16);
}


async function webSearch(query) {
  const engines = [
    `https://www.bing.com/search?q=${encodeURIComponent(query)}&format=rss&setlang=pt-BR&cc=BR`,
    `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`,
  ];

  for (const url of engines) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
          "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
          Accept: "application/rss+xml,text/html;q=0.9,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) continue;

      const body = await res.text();
      const snippets = [];

      if (body.includes("<item>") || body.includes("<rss")) {
        const items = body.match(/<item\b[\s\S]*?<\/item>/gi) || [];
        for (const item of items.slice(0, 8)) {
          const title = item.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1]?.replace(/<[^>]+>/g, " ").trim();
          const description = item.match(/<description[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i)?.[1]?.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();
          const link = item.match(/<link[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i)?.[1]?.trim();
          if (title && (description || link)) snippets.push(`[${title}] (${link || ""})\n${description || ""}`);
        }
      } else {
        const resultBlocks = body.split(/class=["'][^"']*result[^"']*["']/i).slice(1, 9);
        for (const block of resultBlocks) {
          const title = block.match(/<a[^>]+>([^<]+)<\/a>/i)?.[1]?.replace(/<[^>]+>/g, " ").trim();
          const snippet = block.match(/<[^>]*(?:result-snippet|snippet)[^>]*>([\s\S]*?)<\/[^>]+>/i)?.[1]?.replace(/<[^>]+>/g, " ").trim();
          const linkMatch = block.match(/href=["']([^"']+)/i);
          if (title) snippets.push(`[${title}] (${linkMatch?.[1] || ""})\n${snippet || ""}`);
        }
      }

      if (snippets.length > 0) return snippets.join("\n\n");
    } catch (error) {
      console.warn("Busca web indisponível:", url, error.message);
    }
  }

  return "";
}

async function callGroq(systemPrompt, userPrompt) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY não configurada.");

  const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 4000,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user",   content: userPrompt   },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });

  const data = await res.json();
  if (!res.ok) {
    console.error("Groq error:", JSON.stringify(data));
    throw new Error(data.error?.message || `Groq error ${res.status}`);
  }

  return data.choices?.[0]?.message?.content ?? "";
}

async function fetchNews(req, res) {
  const query = String(req.query.q || "medidor inteligente AMI AMR medição elétrica").trim();
  try {
    const result = await extractAll({
      query,
      includeTender: false,
      page: req.query.page,
      pageSize: req.query.pageSize,
      source: String(req.query.source || ""),
      category: String(req.query.category || ""),
      sort: String(req.query.sort || "relevance"),
      minRelevance: Number(req.query.minRelevance) || 0,
    });

    res.json({
      items: result.records.map((record) => ({
        id: stableId(record.id_external || record.original_url || record.title),
        title: record.title,
        summary: record.description,
        url: record.original_url,
        source: record.source,
        image: record.raw_data?.image || "",
        publishedAt: record.published_at,
        collectedAt: record.collected_at,
        category: record.category,
        keywords: record.keywords,
        relevanceScore: record.relevance_score,
      })),
      status: result.status,
      query,
      total: result.total,
      pagination: result.pagination,
      source_status: result.source_status,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ error: "Não foi possível coletar notícias.", detail: error.message });
  }
}

async function fetchTenders(req, res) {
  const query = String(req.query.q || "medidor inteligente medição elétrica AMI AMR").trim();
  try {
    const result = await extractProcurement({
      query,
      page: req.query.page,
      pageSize: req.query.pageSize,
      state: String(req.query.state || ''),
      source: String(req.query.source || ''),
      sort: String(req.query.sort || 'relevance'),
      minRelevance: Number(req.query.minRelevance) || 0,
    });

    res.json({
      items: result.records.map((record) => ({
        id: record.id_external,
        title: record.title,
        description: record.description,
        organ: record.raw_data?.nomeOrgao || record.raw_data?.orgaoEntidade?.razaoSocial || "Órgão não informado",
        city: record.raw_data?.municipioNome || record.raw_data?.nomeMunicipio || "",
        state: record.raw_data?.ufNome || record.raw_data?.uf || "",
        value: record.raw_data?.valorEstimadoTotal || record.raw_data?.valorTotalEstimado || null,
        publicationDate: record.published_at,
        proposalDeadline: record.raw_data?.dataEntregaPropostas || record.raw_data?.dataAberturaProposta || null,
        url: record.original_url,
        source: record.source,
        collectedAt: record.collected_at,
        relevanceScore: record.relevance_score,
      })),
      status: result.status,
      query,
      total: result.total,
      pagination: result.pagination,
      source_status: result.source_status,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ error: "Não foi possível consultar licitações.", detail: error.message });
  }
}

async function research(req, res) {
  const { prompt, system } = req.body;
  if (!prompt) return res.status(400).json({ error: "prompt ausente." });

  try {
    const themeMatch = prompt.match(/sobre:\s*"([^"]+)"/);
    const theme = themeMatch ? themeMatch[1] : prompt.slice(0, 80);

    console.log(`[ETL] Tema: "${theme}"`);
    console.log("[ETL] Buscando dados na web...");

    const year = new Date().getFullYear();
    const [r1, r2, r3] = await Promise.all([
      webSearch(`${theme} dados estatísticas ${year - 1} ${year}`),
      webSearch(`${theme} mercado análise relatório`),
      webSearch(`${theme} comparativo ranking players`),
    ]);

    const searchContext = [r1, r2, r3].filter(Boolean).join("\n\n---\n\n");
    console.log(`[ETL] ${searchContext.length} caracteres coletados`);

    const enrichedPrompt = `${prompt}

=== DADOS COLETADOS VIA WEB SEARCH ===
${searchContext || "Nenhum resultado encontrado — use seu conhecimento base sobre o tema."}
=== FIM DOS DADOS ===

Com base nos dados acima, gere o JSON solicitado.`;

    console.log("[ETL] Enviando para Groq...");
    console.log(`[ETL] Enviando para Groq (${process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b"})...`);
    const text = await callGroq(system || "", enrichedPrompt);
    console.log("[ETL] Resposta recebida.");

    res.json({ text });
  } catch (err) {
    console.error("Error:", err.message);
    res.status(500).json({ error: err.message });
  }
}

async function fetchArticle(req, res) {
  const rawUrl = String(req.query.url || "").trim();
  if (!rawUrl) return res.status(400).json({ error: "URL do artigo ausente." });

  let articleUrl;
  try {
    articleUrl = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: "URL inválida." });
  }

  if (!["http:", "https:"].includes(articleUrl.protocol)) {
    return res.status(400).json({ error: "Protocolo não permitido." });
  }
  const host = articleUrl.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local") || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    return res.status(400).json({ error: "Domínio não permitido." });
  }

  try {
    const response = await fetchWithTimeout(articleUrl.toString(), 15000);
    const html = await response.text();
    const decode = (value = "") => {
      const named = {
        nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">",
        agrave: "à", aacute: "á", acirc: "â", atilde: "ã", egrave: "è", eacute: "é", ecirc: "ê", iacute: "í", oacute: "ó", ocirc: "ô", otilde: "õ", uacute: "ú", ucirc: "û", ccedil: "ç",
        Aacute: "Á", Acirc: "Â", Atilde: "Ã", Eacute: "É", Ecirc: "Ê", Iacute: "Í", Oacute: "Ó", Ocirc: "Ô", Otilde: "Õ", Uacute: "Ú", Ucirc: "Û", Ccedil: "Ç",
      };
      return value
        .replace(/<[^>]+>/g, " ")
        .replace(/&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity) => {
          if (entity.startsWith("#x") || entity.startsWith("#X")) return String.fromCharCode(parseInt(entity.slice(2), 16));
          if (entity.startsWith("#")) return String.fromCharCode(parseInt(entity.slice(1), 10));
          return named[entity] || match;
        })
        .replace(/\s+/g, " ")
        .trim();
    };

    const meta = (property) => html.match(new RegExp(`<meta[^>]+(?:property|name=["'](?:[^"']+)?)=["'][^"']*${property}[^"']*["'][^>]+(?:content=["']([^"']*)["'])`, "i"))?.[1]
      || html.match(new RegExp(`<meta[^>]+(?:content=["']([^"']*)["'])[^>]+(?:property|name=["'][^"']*${property}["'])`, "i"))?.[1]
      || "";

    const jsonLdBlocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
      .map((match) => { try { return JSON.parse(match[1].replace(/<\/?.+?>/g, "").trim()); } catch { return null; } })
      .filter(Boolean);

    const flatLd = jsonLdBlocks.flatMap((block) => Array.isArray(block['@graph']) ? block['@graph'] : [block]);
    const ldArticle = flatLd.find((block) => /Article|NewsArticle|ReportageNewsArticle/i.test(String(block['@type'] || "")));

    const title = decode(meta("og:title") || ldArticle?.headline || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
    const description = decode(meta("og:description") || ldArticle?.description || meta("description") || "");
    const image = meta("og:image") || ldArticle?.image?.url || ldArticle?.image || "";

    const cleanedHtml = html
      .replace(/<(script|style|nav|header|aside|footer)[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<!--([\s\S]*?)-->/g, "");

    const articleBlocks = [...cleanedHtml.matchAll(/<(?:article|main|section|div)[^>]+(?:class|id)=["'][^"']*(?:article|content|conteudo|noticia|materia|entry-content|post-content)[^"']*["'][^>]*>([\s\S]*?)<\/(?:article|main|section|div)>/gi)]
      .map((match) => decode(match[1]))
      .filter((text) => text.length > 220 && !/Planos e Informações Energéticas|Quem é Quem|Ouvidoria|Acesso à Informação/i.test(text))
      .sort((left, right) => right.length - left.length);

    const ldBody = ldArticle?.articleBody ? decode(ldArticle.articleBody) : "";
    const paragraphs = [...cleanedHtml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((match) => decode(match[1]))
      .filter((text) => text.length > 55 && !/cookies|assinatura|compartilhar|navegação/i.test(text));

    const body = ldBody || articleBlocks[0] || paragraphs.join("\n\n");
    const resolvedImage = image && !/\/logo\.(?:png|svg|jpg)/i.test(image)
      ? new URL(image, articleUrl).toString()
      : "";

    res.json({
      title,
      description,
      image: resolvedImage,
      body,
      sourceUrl: articleUrl.toString(),
      collectedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(502).json({ error: "Não foi possível extrair o conteúdo do artigo.", detail: error.message });
  }
}

async function fetchWithTimeout(url, timeout = 15000) {
  return fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; PODSAdministrator/1.0)", Accept: "text/html,application/xhtml+xml,*/*" },
    signal: AbortSignal.timeout(timeout),
  });
}

app.get("/api/news", fetchNews);
app.get("/api/tenders", fetchTenders);
app.post("/api/research", research);
app.post("/api/claude", research);
app.post("/api/extract", async (req, res) => {
  const { query, source } = req.body;
  if (!query) return res.status(400).json({ error: "query é obrigatório." });

  try {
    const result = await extractAll({ query: String(query), source: String(source || ""), includeTender: false });
    res.json({ result });
  } catch (error) {
    res.status(500).json({ error: "Erro ao extrair dados.", detail: error.message });
  }
});
app.get("/api/article", fetchArticle);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Proxy rodando na porta ${PORT}`));