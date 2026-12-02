const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
admin.initializeApp();

const SHARE_BASE_URL = (process.env.SHARE_BASE_URL || "https://podsadministrator.web.app").replace(/\/+$/, "");

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function safeHttpUrl(value, fallback = "") {
  if (!value) return fallback;
  try {
    const url = new URL(value, SHARE_BASE_URL);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

function formatDate(value) {
  if (!value) return "Data não informada";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).format(date);
}

exports.generateReportPDF = onRequest(async (req, res) => {
  try {
    const { htmlContent, title } = req.body;
    if (!htmlContent) {
      res.status(400).send({ error: "htmlContent is required" });
      return;
    }

    res.set("Content-Type", "application/pdf");
    res.status(200).send(Buffer.from(`PDF Report: ${title || "Atlas Report"}`));
  } catch (error) {
    console.error("PDF Generation Error:", error);
    res.status(500).send({ error: error.message });
  }
});

exports.newsShareCard = onRequest({ region: "us-central1" }, async (req, res) => {
  const id = req.path.split("/").filter(Boolean)[1] || "";
  if (!id) {
    res.status(400).type("html").send("<h1>Link de notícia inválido.</h1>");
    return;
  }

  try {
    const snapshot = await admin.firestore().collection("sharedNews").doc(id).get();
    if (!snapshot.exists) {
      res.status(404).type("html").send("<h1>Notícia não encontrada.</h1>");
      return;
    }

    const data = snapshot.data() || {};
    const title = data.title || "Notícia compartilhada";
    const description = data.summary || "Confira esta notícia sobre o setor elétrico.";
    const source = data.source || "PODS Administrator";
    const sourceUrl = safeHttpUrl(data.url, SHARE_BASE_URL);
    const image = safeHttpUrl(data.image, `${SHARE_BASE_URL}/logo.png`);
    const shareUrl = `${SHARE_BASE_URL}/n/${encodeURIComponent(id)}`;
    const appUrl = `${SHARE_BASE_URL}/noticia/${encodeURIComponent(id)}`;
    const publishedAt = formatDate(data.publishedAt);

    res.set("Cache-Control", "public, max-age=300");
    res.status(200).type("html").send(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} · PODS Administrator</title>
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="PODS Administrator" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(image)}" />
  <meta property="og:url" content="${escapeHtml(shareUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(image)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1d1d1f; background: radial-gradient(circle at 15% 10%, #ffd9c7 0, transparent 34%), radial-gradient(circle at 85% 90%, #d8e4ff 0, transparent 30%), #f5f5f7; }
    .card { width: min(680px, 100%); overflow: hidden; border-radius: 28px; background: rgba(255,255,255,.86); border: 1px solid rgba(255,255,255,.9); box-shadow: 0 30px 80px -40px rgba(15,23,42,.35); backdrop-filter: blur(20px); }
    .cover { width: 100%; height: 260px; object-fit: cover; display: block; background: linear-gradient(135deg,#ff6a00,#ffb340); }
    .content { padding: 32px; }
    .eyebrow { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: #ff6a00; }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    h1 { margin: 14px 0 12px; font-size: clamp(26px, 4vw, 40px); line-height: 1.08; letter-spacing: -.03em; }
    p { margin: 0; color: #6e6e73; font-size: 16px; line-height: 1.6; }
    .meta { margin-top: 20px; font-size: 13px; color: #86868b; }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
    a { text-decoration: none; font-weight: 600; border-radius: 999px; padding: 12px 20px; font-size: 14px; transition: transform .2s ease, opacity .2s ease; }
    a:hover { transform: translateY(-1px); opacity: .9; }
    .primary { background: #1d1d1f; color: #fff; }
    .secondary { background: #f0f0f2; color: #1d1d1f; }
    .brand { margin-top: 24px; font-size: 12px; color: #a1a1a6; }
  </style>
</head>
<body>
  <article class="card">
    <img class="cover" src="${escapeHtml(image)}" alt="" />
    <div class="content">
      <div class="eyebrow">${escapeHtml(source)}<span class="dot"></span>${escapeHtml(publishedAt)}</div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(description)}</p>
      <div class="meta">Compartilhado via PODS Administrator · Pesquisa e Inteligência</div>
      <div class="actions">
        <a class="primary" href="${escapeHtml(sourceUrl)}">Ler notícia completa</a>
        <a class="secondary" href="${escapeHtml(appUrl)}">Abrir no PODS</a>
      </div>
      <div class="brand">PODSAdministrator</div>
    </div>
  </article>
</body>
</html>`);
  } catch (error) {
    console.error("News share error:", error);
    res.status(500).type("html").send("<h1>Não foi possível abrir esta notícia.</h1>");
  }
});
