"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Clock3,
  ExternalLink,
  FileBarChart,
  Landmark,
  Loader2,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import PageTransition from "../components/PageTransition";
import { useTitle } from "../hooks/useTitle";
import { useLang } from "../contexts/LangContext";
import { useAuth } from "../contexts/AuthContext";
import {
  useETLResearch,
  type NewsItem,
  type SavedReport,
} from "../hooks/useETLResearch";
import { useMarketFeed } from "../hooks/useMarketFeed";
import { useSavedNews } from "../hooks/useSavedNews";
import { ETLProgress } from "../components/ETL/ETLProgress";
import { ETLResult } from "../components/ETL/ETLResult";
import { NewsCard } from "../components/ETL/NewsCard";
import { TenderCard } from "../components/ETL/TenderCard";
import { MarketFilters } from "../components/ETL/MarketFilters";
import { PaginationControls } from "../components/ETL/PaginationControls";
import { ShareNewsDialog } from "../components/ETL/ShareNewsDialog";
import { PageHero } from "../components/ui/page-hero";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "../components/ui/alert";
import { Skeleton } from "../components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { useEffect, useMemo, useState } from "react";
import { buildShareText, createShareLinkUrl, newsId } from "../utils/newsSharing";

type ArticleData = {
  title: string;
  description: string;
  image: string;
  body: string;
  sourceUrl: string;
  collectedAt: string;
};

export default function EtlResearch() {
  const { t } = useLang();
  const { user } = useAuth();
  useTitle(`${t.sidebar.etlSearch} - PODS Administrator`);

  const {
    theme,
    setTheme,
    sources,
    setSources,
    status,
    progress,
    reportData,
    errorMsg,
    savedReports,
    openSavedReport,
    deleteSavedReport,
    handleStartETL,
  } = useETLResearch();

  const {
    filters,
    updateFilter,
    resetFilters,
    news,
    tenders,
    newsLoading,
    tendersLoading,
    newsPagination,
    tendersPagination,
    newsPage,
    tendersPage,
    setNewsPage,
    setTendersPage,
    error: feedError,
    refresh,
  } = useMarketFeed();

  const { savedNews, isSaved, toggleSave, saving, savedIds } = useSavedNews();

  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);
  const [articleData, setArticleData] = useState<ArticleData | null>(null);
  const [shareTarget, setShareTarget] = useState<NewsItem | null>(null);
  const [shareLink, setShareLink] = useState("");
  const [shareLoading, setShareLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [reportOpen, setReportOpen] = useState(true);

  useEffect(() => {
    if (reportData) setReportOpen(true);
  }, [reportData]);

  const isRunning =
    status === "extracting" ||
    status === "transforming" ||
    status === "loading";
  const buttonDisabled =
    !theme || Object.values(sources).every((value) => !value) || isRunning;

  const visibleNews = useMemo<NewsItem[]>(() => {
    if (!savedOnly) return news;
    return savedNews.map((item) => ({
      id: item.id,
      title: item.title,
      summary: item.summary,
      url: item.url,
      source: item.source,
      image: item.image || "",
      publishedAt: item.publishedAt ?? null,
    }));
  }, [news, savedNews, savedOnly]);

  const openArticle = async (item: NewsItem) => {
    setSelectedArticle(item);
    setArticleLoading(true);
    setArticleData(null);
    try {
      const response = await fetch(
        `${(
          import.meta.env.VITE_ETL_API_URL ||
          "https://podsadministrator.onrender.com"
        ).replace(/\/+$/, "")}/api/article?url=${encodeURIComponent(item.url)}`,
      );
      if (!response.ok) throw new Error("Não foi possível carregar o artigo.");
      setArticleData(await response.json());
    } catch {
      setArticleData({
        title: item.title,
        description: item.summary,
        image: item.image || "",
        body: item.summary,
        sourceUrl: item.url,
        collectedAt: new Date().toISOString(),
      });
    } finally {
      setArticleLoading(false);
    }
  };

  const handleShare = async (item: NewsItem) => {
    if (!user) return;
    setShareTarget(item);
    setShareLink("");
    setCopied(false);
    setShareLoading(true);
    try {
      setShareLink(await createShareLinkUrl(item, user));
    } catch {
      setShareLink("");
    } finally {
      setShareLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!shareLink || !shareTarget) return;
    await navigator.clipboard.writeText(buildShareText(shareTarget, shareLink));
    setCopied(true);
  };

  const handleWhatsApp = () => {
    if (!shareLink || !shareTarget) return;
    const text = encodeURIComponent(buildShareText(shareTarget, shareLink));
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const handleNativeShare = async () => {
    if (!shareTarget || !shareLink) return;
    if (navigator.share) {
      await navigator.share({
        title: shareTarget.title,
        text: `${shareTarget.summary}\n\nLeia na íntegra: ${shareTarget.url}`,
        url: shareLink,
      });
      return;
    }
    await handleCopy();
  };

  return (
    <PageTransition>
      <main className="min-h-screen bg-[var(--bg-app)] px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-[1400px] space-y-7">
          <PageHero
            title="Pesquisa e Inteligência"
            description="Acompanhe notícias do setor elétrico, oportunidades públicas e gere relatórios analíticos com dados realmente úteis."
            icon={<Search className="h-6 w-6" />}
          />

          {isRunning && <ETLProgress status={status} progress={progress} />}
          {status === "error" && (
            <Alert variant="destructive">
              <AlertTitle>Pesquisa não concluída</AlertTitle>
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          )}

          <section className="space-y-4">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <Sparkles className="size-4 text-[var(--accent-color)]" />
                <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Pesquisa ETL
                </h2>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Descreva a análise desejada e gere um relatório completo.
              </p>
            </div>

            <Card className="overflow-hidden border-[var(--border-color)] bg-[var(--card-bg)] shadow-[0_20px_60px_-36px_rgba(15,23,42,0.45)]">
              <CardContent className="p-3 md:p-4">
                <Textarea
                  value={theme}
                  onChange={(event) => setTheme(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      (event.metaKey || event.ctrlKey) &&
                      !buttonDisabled
                    )
                      handleStartETL();
                  }}
                  disabled={isRunning}
                  placeholder="Ex.: Analise o mercado brasileiro de medidores inteligentes em 2026 e identifique tendências, empresas, riscos e oportunidades..."
                  className="min-h-32 resize-none border-0 bg-transparent px-2 py-2 text-base leading-relaxed shadow-none focus-visible:ring-0 md:text-lg"
                />
                <div className="mt-2 flex flex-col gap-3 border-t border-[var(--border-color)]/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-2">
                    {(["api", "db", "web", "docs"] as const).map((source) => (
                      <button
                        key={source}
                        type="button"
                        disabled={isRunning}
                        onClick={() =>
                          setSources((current) => ({
                            ...current,
                            [source]: !current[source],
                          }))
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                          sources[source]
                            ? "border-[var(--accent-color)]/30 bg-[var(--accent-color)]/10 text-[var(--accent-color)]"
                            : "border-[var(--border-color)] bg-[var(--bg-app)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {source}
                      </button>
                    ))}
                  </div>
                  <Button onClick={handleStartETL} disabled={buttonDisabled} className="min-w-40 rounded-full">
                    {isRunning ? <Loader2 className="animate-spin" /> : <Sparkles />}
                    {isRunning ? "Gerando relatório" : "Gerar relatório"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <AnimatePresence>
              {status === "done" && reportData && reportOpen && (
                <ETLResult reportData={reportData} onClose={() => setReportOpen(false)} />
              )}
            </AnimatePresence>

            {status === "done" && reportData && !reportOpen && (
              <Card className="border-[var(--border-color)] bg-[var(--card-bg)]">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
                      <FileBarChart className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{reportData.theme}</p>
                      <p className="text-xs text-[var(--text-secondary)]">Relatório fechado · {reportData.date}</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setReportOpen(true)}>
                    Abrir relatório
                  </Button>
                </CardContent>
              </Card>
            )}

            <div className="pt-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Reports anteriores
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Arquivos gerados por você
                  </p>
                </div>
                {savedReports.length > 0 && <Badge variant="outline">{savedReports.length}</Badge>}
              </div>
              {savedReports.length === 0 ? (
                <Card className="border-dashed border-[var(--border-color)] bg-[var(--card-bg)]/50">
                  <CardContent className="flex items-center gap-3 py-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-[var(--muted)] text-[var(--text-secondary)]">
                      <Clock3 className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">Nenhum report salvo</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Seu histórico aparecerá aqui após a primeira geração.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-2 md:grid-cols-2">
                  {savedReports.slice(0, 6).map((report: SavedReport) => (
                    <div
                      key={report.id}
                      className="group flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] p-3 transition-all hover:border-[var(--accent-color)]/40"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
                        <FileBarChart className="size-4" />
                      </div>
                      <button type="button" onClick={() => openSavedReport(report)} className="min-w-0 flex-1 text-left">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">{report.title}</p>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{report.reportData.date}</p>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => deleteSavedReport(report.id)}
                        aria-label="Excluir report"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-6 border-t border-[var(--border-color)] pt-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Mercado em movimento
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Notícias e oportunidades filtradas, carregadas sob demanda.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={refresh} disabled={newsLoading || tendersLoading}>
                <RefreshCw className={newsLoading || tendersLoading ? "animate-spin" : ""} />
                Atualizar
              </Button>
            </div>

            {feedError && (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível atualizar o mercado</AlertTitle>
                <AlertDescription>{feedError}</AlertDescription>
              </Alert>
            )}

            <MarketFilters
              filters={filters}
              updateFilter={updateFilter}
              resetFilters={resetFilters}
              newsTotal={newsPagination.total}
              tendersTotal={tendersPagination.total}
            />

            <div className="grid gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">Notícias</h3>
                    <Badge variant="outline">{newsPagination.total}</Badge>
                  </div>
                  <Button
                    variant={savedOnly ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setSavedOnly((current) => !current)}
                  >
                    <Bookmark className={savedOnly ? "fill-current" : ""} />
                    Salvos ({savedIds.size})
                  </Button>
                </div>

                {newsLoading ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {[1, 2, 3, 4].map((item) => (
                      <Skeleton key={item} className="h-52 rounded-2xl" />
                    ))}
                  </div>
                ) : visibleNews.length === 0 ? (
                  <Card className="border-dashed border-[var(--border-color)] bg-[var(--card-bg)]/50">
                    <CardContent className="py-8 text-center text-sm text-[var(--text-secondary)]">
                      {savedOnly ? "Nenhuma notícia salva ainda." : "Nenhuma notícia encontrada para estes filtros."}
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {visibleNews.map((item, index) => (
                      <NewsCard
                        key={newsId(item)}
                        news={item}
                        index={index}
                        saved={isSaved(newsId(item))}
                        saving={saving === newsId(item)}
                        onOpen={openArticle}
                        onToggleSave={toggleSave}
                        onShare={handleShare}
                      />
                    ))}
                  </div>
                )}

                {!savedOnly && (
                  <PaginationControls
                    page={newsPage}
                    totalPages={newsPagination.totalPages}
                    total={newsPagination.total}
                    onPageChange={setNewsPage}
                    disabled={newsLoading}
                  />
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">Licitações Eletra</h3>
                  <Badge variant="outline">{tendersPagination.total}</Badge>
                </div>
                {tendersLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((item) => (
                      <Skeleton key={item} className="h-24 rounded-xl" />
                    ))}
                  </div>
                ) : tenders.length === 0 ? (
                  <Card className="border-dashed border-[var(--border-color)] bg-[var(--card-bg)]/50">
                    <CardContent className="flex min-h-28 items-center gap-3 py-5">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--muted)] text-[var(--text-secondary)]">
                        <Landmark className="size-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          Nenhuma licitação encontrada
                        </p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          Ajuste o termo buscado ou a UF para ver mais oportunidades.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {tenders.map((item, index) => (
                      <TenderCard key={item.id || `${item.url}-${index}`} tender={item} index={index} />
                    ))}
                  </div>
                )}

                <PaginationControls
                  page={tendersPage}
                  totalPages={tendersPagination.totalPages}
                  total={tendersPagination.total}
                  onPageChange={setTendersPage}
                  disabled={tendersLoading}
                />
              </div>
            </div>
          </section>

          <Dialog
            open={Boolean(selectedArticle)}
            onOpenChange={(open) => {
              if (!open) {
                setSelectedArticle(null);
                setArticleData(null);
              }
            }}
          >
            <DialogContent
              showCloseButton
              data-lenis-prevent
              className="max-h-[90vh] w-[min(92vw,900px)] max-w-none overflow-y-auto rounded-2xl border-[var(--border-color)] bg-[var(--card-bg)] p-0 sm:max-w-none"
            >
              {articleLoading ? (
                <div className="space-y-5 p-6 md:p-10">
                  <Skeleton className="h-5 w-28 rounded-full" />
                  <Skeleton className="h-12 w-4/5 rounded-xl" />
                  <Skeleton className="h-[320px] w-full rounded-2xl" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-[92%]" />
                  <Skeleton className="h-4 w-[84%]" />
                </div>
              ) : articleData && selectedArticle ? (
                <article>
                  {articleData.image && (
                    <img src={articleData.image} alt="" className="aspect-[16/7] w-full object-cover" />
                  )}
                  <div className="mx-auto max-w-[760px] px-6 py-8 md:px-10 md:py-10">
                    <DialogHeader className="gap-3">
                      <Badge variant="outline" className="w-fit">{selectedArticle.source}</Badge>
                      <DialogTitle className="text-3xl leading-tight font-semibold tracking-tight text-[var(--text-primary)] md:text-5xl">
                        {articleData.title}
                      </DialogTitle>
                      {articleData.description && (
                        <DialogDescription className="text-base leading-relaxed text-[var(--text-secondary)] md:text-lg">
                          {articleData.description}
                        </DialogDescription>
                      )}
                    </DialogHeader>
                    <div className="mt-6 flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleSave(selectedArticle)}
                        disabled={saving === newsId(selectedArticle)}
                      >
                        {isSaved(newsId(selectedArticle)) ? <Bookmark className="fill-current" /> : <Bookmark />}
                        {isSaved(newsId(selectedArticle)) ? "Salvo" : "Salvar"}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleShare(selectedArticle)}>
                        <Share2 /> Compartilhar
                      </Button>
                    </div>
                    <div className="mt-8 border-t border-[var(--border-color)] pt-6">
                      <div className="prose prose-sm max-w-none text-[var(--text-primary)] md:prose-base">
                        {articleData.body ? (
                          articleData.body.split(/\n\n+/).map((paragraph, index) => (
                            <p key={index} className="mb-5 leading-7 text-[var(--text-secondary)]">
                              {paragraph}
                            </p>
                          ))
                        ) : (
                          <p className="text-[var(--text-secondary)]">Não foi possível obter o texto completo.</p>
                        )}
                      </div>
                    </div>
                    {articleData.sourceUrl && (
                      <div className="mt-8 border-t border-[var(--border-color)] pt-5">
                        <a
                          href={articleData.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent-color)] hover:underline"
                        >
                          Ler matéria completa na fonte <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              ) : null}
            </DialogContent>
          </Dialog>

          <ShareNewsDialog
            news={shareTarget}
            link={shareLink}
            loading={shareLoading}
            copied={copied}
            onOpenChange={(open) => {
              if (!open) {
                setShareTarget(null);
                setShareLink("");
              }
            }}
            onCopy={handleCopy}
            onWhatsApp={handleWhatsApp}
            onNativeShare={handleNativeShare}
          />
        </div>
      </main>
    </PageTransition>
  );
}
