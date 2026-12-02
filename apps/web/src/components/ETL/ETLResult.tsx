import { motion } from "framer-motion";
import { ArrowDownToLine, Check, Compass, Quote, Sparkles, X } from "lucide-react";
import type { ReportData } from "../../types";
import { downloadETLReport } from "../../utils/reportExporter";

interface ETLResultProps {
  reportData: ReportData;
  onClose?: () => void;
}

const insightStyles = ["bg-emerald-500/10 text-emerald-600", "bg-sky-500/10 text-sky-600", "bg-amber-500/10 text-amber-600", "bg-violet-500/10 text-violet-600"];

export function ETLResult({ reportData, onClose }: ETLResultProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden rounded-[32px] border border-[var(--border-color)] bg-[var(--card-bg)] shadow-[0_30px_80px_-50px_rgba(15,23,42,0.45)]"
    >
      <div className="relative overflow-hidden border-b border-[var(--border-color)] bg-gradient-to-br from-[var(--accent-color)]/10 via-transparent to-sky-500/10 px-6 py-8 md:px-10 md:py-10">
        <div className="absolute -right-12 -top-16 size-56 rounded-full bg-[var(--accent-color)]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-color)]">
              <Sparkles className="size-3.5" /> Relatório ETL
            </div>
            <h3 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text-primary)] md:text-4xl">
              {reportData.theme}
            </h3>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {reportData.date} · {reportData.metrics.length} métricas · {reportData.insights.length} insights
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadETLReport(reportData)}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--text-primary)] px-5 py-3 text-sm font-semibold text-[var(--card-bg)] transition-transform hover:-translate-y-0.5"
            >
              <ArrowDownToLine className="size-4" /> Baixar PDF
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar relatório"
                className="inline-flex size-11 items-center justify-center rounded-full border border-[var(--border-color)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-8 px-6 py-8 md:px-10 md:py-10">
        {reportData.summary && (
          <section className="flex gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-app)]/60 p-5 md:p-6">
            <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
              <Quote className="size-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                Resumo executivo
              </p>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-primary)] md:text-base">
                {reportData.summary}
              </p>
            </div>
          </section>
        )}

        {reportData.metrics.length > 0 && (
          <section>
            <SectionTitle title="Métricas principais" description="Indicadores extraídos da análise" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {reportData.metrics.map((metric, index) => (
                <motion.div
                  key={`${metric.label}-${index}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * index }}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-app)]/50 p-4 transition-transform hover:-translate-y-0.5"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {metric.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                    {metric.value}
                    {metric.unit && <span className="ml-1 text-sm font-normal text-[var(--text-secondary)]">{metric.unit}</span>}
                  </p>
                  {metric.context && (
                    <p className="mt-2 text-[11px] leading-snug text-[var(--text-secondary)]">{metric.context}</p>
                  )}
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {reportData.comparisons.length > 0 && (
          <section>
            <SectionTitle title="Comparativos" description="Players e categorias analisados" />
            <div className="grid gap-3 md:grid-cols-2">
              {reportData.comparisons.map((comparison, comparisonIndex) => (
                <div key={`${comparison.category}-${comparisonIndex}`} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-app)]/50 p-4">
                  <div className="flex items-center gap-2">
                    <Compass className="size-4 text-[var(--accent-color)]" />
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{comparison.category}</p>
                  </div>
                  <div className="mt-3 divide-y divide-[var(--border-color)]">
                    {comparison.items.map((item, itemIndex) => (
                      <div key={`${item.name}-${itemIndex}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <span className="truncate text-[var(--text-secondary)]">{item.name}</span>
                        <span className="flex shrink-0 items-center gap-2 font-medium text-[var(--text-primary)]">
                          {item.value}
                          {item.trend && <span className="text-[11px] text-[var(--accent-color)]">{item.trend}</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {reportData.insights.length > 0 && (
          <section>
            <SectionTitle title="Insights estratégicos" description="Sinais que merecem atenção" />
            <div className="grid gap-3 md:grid-cols-2">
              {reportData.insights.map((insight, index) => (
                <div key={`${insight.text}-${index}`} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-app)]/50 p-4">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${insightStyles[index % insightStyles.length]}`}>
                    {insight.type}
                  </span>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)]">{insight.text}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {reportData.sources.length > 0 && (
          <section className="border-t border-[var(--border-color)] pt-6">
            <SectionTitle title="Fontes" description="Referências consultadas" />
            <div className="flex flex-wrap gap-2">
              {reportData.sources.map((source, index) => (
                <span key={`${source}-${index}`} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-app)]/50 px-3 py-1.5 text-xs text-[var(--text-secondary)]">
                  <Check className="size-3 text-emerald-500" /> {source}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>
    </motion.div>
  );
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4">
      <h4 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">{title}</h4>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">{description}</p>
    </div>
  );
}
