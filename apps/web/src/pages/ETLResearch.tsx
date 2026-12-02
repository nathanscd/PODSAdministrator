"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Clock3,
  ExternalLink,
  FileBarChart,
  Landmark,
  Loader2,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import PageTransition from "../components/PageTransition";
import { useTitle } from "../hooks/useTitle";
import { useLang } from "../contexts/LangContext";
import {
  useETLResearch,
  type NewsItem,
  type SavedReport,
  type TenderItem,
} from "../hooks/useETLResearch";
import { ETLProgress } from "../components/ETL/ETLProgress";
import { ETLResult } from "../components/ETL/ETLResult";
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
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../components/ui/pagination";
import { useEffect, useMemo, useState } from "react";

export default function EtlResearch() {
  const { t } = useLang();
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
    news,
    tenders,
    savedReports,
    marketLoading,
    openSavedReport,
    deleteSavedReport,
    handleStartETL,
  } = useETLResearch();

  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);
  const [articleData, setArticleData] = useState<{
    title: string;
    description: string;
    image: string;
    body: string;
    sourceUrl: string;
    collectedAt: string;
  } | null>(null);

  const [newsPage, setNewsPage] = useState(1);
  const NEWS_PAGE_SIZE = 6;
  const newsTotalPages = Math.max(1, Math.ceil(news.length / NEWS_PAGE_SIZE));
  const paginatedNews = useMemo(() => {
    const start = (newsPage - 1) * NEWS_PAGE_SIZE;
    return news.slice(start, start + NEWS_PAGE_SIZE);
  }, [news, newsPage]);

  const isRunning =
    status === "extracting" ||
    status === "transforming" ||
    status === "loading";
  const buttonDisabled =
    !theme || Object.values(sources).every((value) => !value) || isRunning;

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
        image: "",
        body: item.summary,
        sourceUrl: item.url,
        collectedAt: new Date().toISOString(),
      });
    } finally {
      setArticleLoading(false);
    }
  };

  useEffect(() => {
    setNewsPage(1);
  }, [news]);

  if (marketLoading) {
    return (
      <PageTransition>
        <FullPageLoading />
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <main className="min-h-screen bg-[var(--bg-app)] px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-[1400px] space-y-7">
          <PageHero
            title="Pesquisa e Inteligência"
            description="Acompanhe notícias do setor elétrico, oportunidades públicas e gere relatórios analíticos com dados realmente úteis."
            icon={<Search className="h-6 w-6" />}
          />

          <div className="space-y-6">
            {isRunning && <ETLProgress status={status} progress={progress} />}
            {status === "error" && (
              <Alert variant="destructive">
                <AlertTitle>Pesquisa não concluída</AlertTitle>
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            )}
          </div>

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
                  <Button
                    onClick={handleStartETL}
                    disabled={buttonDisabled}
                    className="min-w-40 rounded-full"
                  >
                    {isRunning ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Sparkles />
                    )}
                    {isRunning ? "Gerando relatório" : "Gerar relatório"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {isRunning && <ETLProgress status={status} progress={progress} />}
            {status === "error" && (
              <Alert variant="destructive">
                <AlertTitle>Pesquisa não concluída</AlertTitle>
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            )}

            <AnimatePresence>
              {status === "done" && reportData && (
                <ETLResult reportData={reportData} />
              )}
            </AnimatePresence>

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
                {savedReports.length > 0 && (
                  <Badge variant="outline">{savedReports.length}</Badge>
                )}
              </div>
              {savedReports.length === 0 ? (
                <Card className="border-dashed border-[var(--border-color)] bg-[var(--card-bg)]/50">
                  <CardContent className="flex items-center gap-3 py-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-[var(--muted)] text-[var(--text-secondary)]">
                      <Clock3 className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Nenhum report salvo
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Seu histórico aparecerá aqui após a primeira geração.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-2 md:grid-cols-2">
                  {savedReports.slice(0, 6).map((report) => (
                    <div
                      key={report.id}
                      className="group flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] p-3 transition-all hover:border-[var(--accent-color)]/40"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
                        <FileBarChart className="size-4" />
                      </div>
                      <button
                        type="button"
                        onClick={() => openSavedReport(report)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {report.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {report.reportData.date}
                        </p>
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

          <section className="space-y-8 border-t border-[var(--border-color)] pt-8">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Mercado em movimento
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Notícias do setor elétrico e oportunidades públicas em um só
                lugar.
              </p>
            </div>

            <div className="grid gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Notícias
                  </h3>
                  <Badge variant="outline">{news.length}</Badge>
                </div>
                {marketLoading ? (
                  <LoadingCards />
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {paginatedNews.map((item, index) => (
                      <motion.button
                        key={`${item.title}-${index}`}
                        type="button"
                        onClick={() => openArticle(item)}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.04 }}
                        className="group text-left"
                      >
                        <Card className="h-full border-[var(--border-color)]/70 bg-[var(--card-bg)] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-[var(--accent-color)]/40">
                          <CardHeader className="pb-3">
                            <Badge variant="outline" className="w-fit">
                              {item.source}
                            </Badge>
                            <CardTitle className="mt-2 line-clamp-2 text-base">
                              {item.title}
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <CardDescription className="line-clamp-3">
                              {item.summary}
                            </CardDescription>
                            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-color)]">
                              Ler notícia <ExternalLink className="size-3" />
                            </span>
                          </CardContent>
                        </Card>
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Licitações abertas
                  </h3>
                  <Badge variant="outline">{tenders.length}</Badge>
                </div>
                {marketLoading ? (
                  <LoadingCards />
                ) : tenders.length === 0 ? (
                  <Card className="border-dashed border-[var(--border-color)] bg-[var(--card-bg)]/50">
                    <CardContent className="flex min-h-28 items-center gap-3 py-5">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--muted)] text-[var(--text-secondary)]">
                        <Landmark className="size-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          Nenhuma licitação confirmada encontrada
                        </p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          A consulta pública não retornou oportunidades
                          verificáveis no momento.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {tenders.slice(0, 8).map((item, index) => (
                      <motion.div
                        key={item.id || index}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.04 }}
                        className="rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] p-3 transition-all hover:border-[var(--accent-color)]/40"
                      >
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
                            <Landmark className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-medium text-[var(--text-primary)]">
                              {item.title}
                            </p>
                            <p className="mt-1 line-clamp-1 text-xs text-[var(--text-secondary)]">
                              {[item.organ, item.city, item.state]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            render={
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                              />
                            }
                            aria-label="Abrir edital"
                          >
                            <ExternalLink />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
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
              ) : articleData ? (
                <article>
                  {articleData.image && (
                    <img
                      src={articleData.image}
                      alt=""
                      className="aspect-[16/7] w-full object-cover"
                    />
                  )}
                  <div className="mx-auto max-w-[760px] px-6 py-8 md:px-10 md:py-10">
                    <DialogHeader className="gap-3">
                      <Badge variant="outline" className="w-fit">
                        {selectedArticle?.source}
                      </Badge>
                      <DialogTitle className="text-3xl leading-tight font-semibold tracking-tight text-[var(--text-primary)] md:text-5xl">
                        {articleData.title}
                      </DialogTitle>
                      {articleData.description && (
                        <DialogDescription className="text-base leading-relaxed text-[var(--text-secondary)] md:text-lg">
                          {articleData.description}
                        </DialogDescription>
                      )}
                    </DialogHeader>
                    <div className="mt-8 border-t border-[var(--border-color)] pt-6">
                      <div className="prose prose-sm max-w-none text-[var(--text-primary)] md:prose-base">
                        {articleData.body ? (
                          articleData.body
                            .split(/\n\n+/)
                            .map((paragraph, index) => (
                              <p
                                key={index}
                                className="mb-5 leading-7 text-[var(--text-secondary)]"
                              >
                                {paragraph}
                              </p>
                            ))
                        ) : (
                          <p className="text-[var(--text-secondary)]">
                            Não foi possível obter o texto completo.
                          </p>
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
                          Ler matéria completa na fonte{" "}
                          <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              ) : null}
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </PageTransition>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
        {title}
      </h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
    </div>
  );
}

function FullPageLoading() {
  return (
    <main className="min-h-screen bg-[var(--bg-app)] px-5 py-8 md:px-10 md:py-10">
      <div className="mx-auto max-w-[1400px] space-y-7">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
          <div className="grid gap-3 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <Skeleton key={item} className="h-52 rounded-2xl" />
            ))}
          </div>
          <div className="space-y-3">
            {[1, 2, 3, 4].map((item) => (
              <Skeleton key={item} className="h-24 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

function LoadingCards() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="h-48 animate-pulse rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)]"
        />
      ))}
    </div>
  );
}
