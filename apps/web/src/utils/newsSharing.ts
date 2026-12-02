import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { NewsItem } from "../hooks/useETLResearch";

export function newsId(news: Pick<NewsItem, "id" | "url" | "title">): string {
  if (news.id) return news.id;
  const value = news.url || news.title;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export async function createShareLinkUrl(
  news: NewsItem,
  user: { uid: string; displayName?: string | null; email?: string | null },
): Promise<string> {
  const id = newsId(news);
  const ref = doc(db, "sharedNews", id);
  const existing = await getDoc(ref);
  if (!existing.exists()) {
    await setDoc(ref, {
      id,
      title: news.title,
      summary: news.summary,
      url: news.url,
      source: news.source,
      image: news.image || "",
      publishedAt: news.publishedAt || null,
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
    });
  }

  return `${window.location.origin}/n/${encodeURIComponent(id)}`;
}

export function buildShareText(news: NewsItem, link: string): string {
  return [
    news.title,
    news.summary,
    `Leia na íntegra: ${news.url}`,
    link,
  ].filter(Boolean).join("\n\n");
}
