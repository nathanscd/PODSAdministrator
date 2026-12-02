import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { ArrowUpRight, ExternalLink, Share2 } from "lucide-react";
import { db } from "../firebase";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";

interface SharedNews {
  title: string;
  summary: string;
  url: string;
  source: string;
  image?: string;
  publishedAt?: string | null;
}

export default function SharedNewsPage() {
  const { id = "" } = useParams();
  const [news, setNews] = useState<SharedNews | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getDoc(doc(db, "sharedNews", id))
      .then((snapshot) => {
        if (cancelled) return;
        setNews(snapshot.exists() ? (snapshot.data() as SharedNews) : null);
        if (!snapshot.exists()) setError("Notícia não encontrada.");
      })
      .catch(() => {
        if (!cancelled) setError("Não foi possível carregar esta notícia.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [id]);

  const share = async () => {
    if (!news) return;
    try {
      await navigator.share({
        title: news.title,
        text: `${news.summary}\n\nLeia na íntegra: ${news.url}`,
        url: window.location.href,
      });
    } catch {
      await navigator.clipboard.writeText(
        `${news.title}\n\n${news.summary}\n\nLeia na íntegra: ${news.url}\n\n${window.location.href}`,
      );
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] p-6">
        <Skeleton className="h-[420px] w-full max-w-2xl rounded-3xl" />
      </main>
    );
  }

  if (error || !news) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] p-6 text-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#1d1d1f]">Notícia indisponível</h1>
          <p className="mt-2 text-sm text-[#6e6e73]">{error || "Link inválido."}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f5f7] px-5 py-10 font-[Inter,system-ui,sans-serif] text-[#1d1d1f]">
      <article className="mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-white bg-white/85 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-xl">
        {news.image && <img src={news.image} alt="" className="h-64 w-full object-cover" />}
        <div className="p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#ff6a00]">
            <Badge variant="outline">{news.source}</Badge>
            <span>Compartilhado via PODS</span>
          </div>
          <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{news.title}</h1>
          <p className="mt-4 text-base leading-relaxed text-[#6e6e73]">{news.summary}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              render={<a href={news.url} target="_blank" rel="noreferrer" />}
              className="rounded-full bg-[#1d1d1f] text-white hover:bg-[#1d1d1f]/90"
            >
              Ler notícia <ExternalLink className="size-4" />
            </Button>
            <Button variant="outline" className="rounded-full" onClick={share}>
              <Share2 /> Compartilhar
            </Button>
          </div>
          <div className="mt-8 flex items-center gap-1 border-t border-black/5 pt-5 text-xs text-[#86868b]">
            PODSAdministrator <ArrowUpRight className="size-3" /> Pesquisa e Inteligência
          </div>
        </div>
      </article>
    </main>
  );
}
