import { motion } from "framer-motion";
import { CalendarDays, ExternalLink, Landmark, Wallet } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import type { TenderItem } from "../../hooks/useETLResearch";

interface TenderCardProps {
  tender: TenderItem;
  index: number;
}

const formatDate = (value: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(date);
};

const formatValue = (value: number | null) => {
  if (!value || Number.isNaN(Number(value))) return "";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact" }).format(Number(value));
};

export function TenderCard({ tender, index }: TenderCardProps) {
  const details = [tender.organ, tender.city, tender.state].filter(Boolean).join(" · ");
  const value = formatValue(tender.value);
  const deadline = formatDate(tender.proposalDeadline);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.24) }}
      className="rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] p-3 transition-all hover:border-[var(--accent-color)]/40"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
          <Landmark className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="w-fit text-[10px]">{tender.source}</Badge>
            {tender.relevanceScore ? (
              <span className="text-[10px] text-[var(--text-secondary)]"> relevância {tender.relevanceScore}</span>
            ) : null}
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm font-medium text-[var(--text-primary)]">{tender.title}</p>
          <p className="mt-1 line-clamp-1 text-xs text-[var(--text-secondary)]">{details}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)]">
            {value && <span className="inline-flex items-center gap-1"><Wallet className="size-3" />{value}</span>}
            {deadline && <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" />Até {deadline}</span>}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          render={<a href={tender.url} target="_blank" rel="noreferrer" />}
          aria-label="Abrir edital"
        >
          <ExternalLink />
        </Button>
      </div>
    </motion.div>
  );
}
