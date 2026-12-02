import { useCallback, useEffect, useMemo, useState } from "react";
import { deleteDoc, doc, onSnapshot, query, collection, setDoc, serverTimestamp, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import type { NewsItem } from "./useETLResearch";
import { newsId } from "../utils/newsSharing";

export interface SavedNews {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  image?: string;
  publishedAt?: string | null;
  savedByUid: string;
  savedByName: string;
  createdAt?: unknown;
}

export const useSavedNews = () => {
  const { user } = useAuth();
  const [savedNews, setSavedNews] = useState<SavedNews[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      setSavedNews([]);
      return;
    }
    const savedQuery = query(
      collection(db, "savedNews"),
      where("savedByUid", "==", user.uid),
    );
    return onSnapshot(savedQuery, (snapshot) => {
      setSavedNews(
        snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as SavedNews[],
      );
    });
  }, [user?.uid]);

  const savedIds = useMemo(
    () => new Set(savedNews.map((item) => item.id)),
    [savedNews],
  );

  const isSaved = useCallback((id: string) => savedIds.has(id), [savedIds]);

  const toggleSave = useCallback(async (news: NewsItem) => {
    if (!user?.uid) return;
    const id = newsId(news);
    const docId = `${user.uid}_${id}`;
    setSaving(id);
    try {
      if (savedIds.has(id)) {
        await deleteDoc(doc(db, "savedNews", docId));
        return;
      }
      await setDoc(doc(db, "savedNews", docId), {
        id,
        title: news.title,
        summary: news.summary,
        url: news.url,
        source: news.source,
        image: news.image || "",
        publishedAt: news.publishedAt || null,
        savedByUid: user.uid,
        savedByName: user.displayName || user.email || "Usuário",
        createdAt: serverTimestamp(),
      });
    } finally {
      setSaving(null);
    }
  }, [savedIds, user]);

  return { savedNews, savedIds, isSaved, toggleSave, saving };
};
