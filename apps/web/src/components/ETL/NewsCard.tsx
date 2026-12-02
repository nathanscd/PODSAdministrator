import { motion } from "framer-motion";
import { Bookmark, BookmarkCheck, ExternalLink, Share2 } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import type { NewsItem } from "../../hooks/useETLResearch";

interface NewsCardProps {
  news: NewsItem;
  index: number;
  saved: boolean;
  saving: boolean;
  onOpen: (news: NewsItem) => void;
  onToggleSave: (news: NewsItem) => void;
  onShare: (news: NewsItem) => void;
}

const formatDate = (value: string | null) => {
  if (!value) return "Data não informada";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

export function NewsCard({ news, index, saved, saving, onOpen, onToggleSave, onShare }: NewsCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.24) }}
      className="group"
    >
      <Card className="flex h-full flex-col overflow-hidden border-[var(--border-color)]/70 bg-[var(--card-bg)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--accent-color)]/40 hover:shadow-[0_18px_40px_-30px_rgba(15,23,42,0.5)]">
        {news.image && (
          <div className="h-32 w-full overflow-hidden bg-[var(--muted)]">
            <img src={news.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
          </div>
        )}
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="outline" className="w-fit">{news.source}</Badge>
            <span className="text-[10px] text-[var(--text-secondary)]">{formatDate(news.publishedAt)}</span>
          </div>
          <CardTitle className="mt-2 line-clamp-2 text-base">
            <button type="button" onClick={() => onOpen(news)} className="text-left hover:text-[var(--accent-color)]">
              {news.title}
            </button>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-4">
          <button type="button" onClick={() => onOpen(news)} className="text-left">
            <p className="line-clamp-3 text-sm text-[var(--text-secondary)]">{news.summary}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-color)]">
              Ler notícia <ExternalLink className="size-3" />
            </span>
          </button>
          <div className="flex items-center gap-1 border-t border-[var(--border-color)]/60 pt-3">
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={saving}
              onClick={() => onToggleSave(news)}
              aria-label={saved ? "Remover notícia salva" : "Salvar notícia"}
              title={saved ? "Remover dos salvos" : "Salvar notícia"}
            >
              {saved ? <BookmarkCheck className="text-[var(--accent-color)]" /> : <Bookmark />}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onShare(news)}
              aria-label="Compartilhar notícia"
              title="Compartilhar notícia"
            >
              <Share2 />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
