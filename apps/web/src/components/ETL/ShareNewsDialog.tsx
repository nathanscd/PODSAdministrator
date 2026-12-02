import { Check, Copy, ExternalLink, ImageIcon, Link2, MessageCircle, Share2 } from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import type { NewsItem } from "../../hooks/useETLResearch";

interface ShareNewsDialogProps {
  news: NewsItem | null;
  link: string;
  loading: boolean;
  copied: boolean;
  onOpenChange: (open: boolean) => void;
  onCopy: () => void;
  onWhatsApp: () => void;
  onNativeShare: () => void;
}

export function ShareNewsDialog({
  news,
  link,
  loading,
  copied,
  onOpenChange,
  onCopy,
  onWhatsApp,
  onNativeShare,
}: ShareNewsDialogProps) {
  return (
    <Dialog open={Boolean(news)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(92vw,520px)] rounded-2xl border-[var(--border-color)] bg-[var(--card-bg)] p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
              <Share2 className="size-4" />
            </div>
            <div>
              <DialogTitle>Compartilhar notícia</DialogTitle>
              <DialogDescription>
                Um card bonito será exibido no WhatsApp e em outras redes.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {news && (
          <div className="mt-4 space-y-4">
            <div className="overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)]/60">
              {news.image ? (
                <img src={news.image} alt="" className="h-36 w-full object-cover" />
              ) : (
                <div className="flex h-24 items-center justify-center bg-[var(--muted)] text-[var(--text-secondary)]">
                  <ImageIcon className="size-6" />
                </div>
              )}
              <div className="p-3">
                <Badge variant="outline" className="w-fit">{news.source}</Badge>
                <p className="mt-2 line-clamp-2 text-sm font-medium text-[var(--text-primary)]">{news.title}</p>
                <a
                  href={news.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-color)] hover:underline"
                >
                  Abrir notícia original <ExternalLink className="size-3" />
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)]/60 p-2">
              <Link2 className="ml-2 size-4 shrink-0 text-[var(--text-secondary)]" />
              <input
                readOnly
                value={loading ? "Gerando link..." : link || "Não foi possível gerar o link."}
                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-secondary)] outline-none"
              />
              <Button size="sm" onClick={onCopy} disabled={loading || !link}>
                {copied ? <Check /> : <Copy />}
                {copied ? "Copiado" : "Copiar texto"}
              </Button>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              O texto copiado inclui o link da notícia original e o link do card com imagem.
            </p>

            <div className="flex flex-wrap gap-2">
              <Button onClick={onWhatsApp} disabled={loading || !link} className="rounded-full">
                <MessageCircle /> WhatsApp
              </Button>
              <Button variant="outline" onClick={onNativeShare} disabled={loading || !link} className="rounded-full">
                <Share2 /> Compartilhar
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
