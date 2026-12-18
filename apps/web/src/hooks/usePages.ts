import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  or,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { db, auth } from "../firebase";
import {
  createEmptySpreadsheet,
  toStoredSpreadsheet,
} from "../utils/spreadsheet";
import type { Page, PageType } from "../types";

function toMillis(value: unknown): number {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "object" && value !== null) {
    if ("toMillis" in value) {
      try {
        return (value as { toMillis: () => number }).toMillis();
      } catch {
        return 0;
      }
    }
    if ("seconds" in value) {
      return Number((value as { seconds: number }).seconds) * 1000;
    }
  }
  return 0;
}

function sortPages(list: Page[]): Page[] {
  return [...list].sort((a, b) => {
    const time = (page: Page) => {
      const record = page as unknown as Record<string, unknown>;
      return toMillis(record.createdAt) || toMillis(record.updatedAt);
    };
    return time(b) - time(a);
  });
}

export function usePages() {
  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoaded, setAdminLoaded] = useState(false);
  const [currentUser, setCurrentUser] = useState(auth.currentUser);

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (!user) {
        setLoading(false);
        setAdminLoaded(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const checkAdmin = async () => {
      try {
        const userDoc = await getDoc(doc(db, "users", currentUser.uid));
        if (userDoc.exists()) {
          setIsAdmin(userDoc.data().isAdmin === true);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setAdminLoaded(true);
      }
    };
    void checkAdmin();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !adminLoaded) return;

    // Sem `orderBy` aqui de propósito: o Firestore descarta documentos que não
    // têm o campo ordenado (os docs vinculados a oportunidade não têm
    // createdAt) e o ramo do `or(...)` pediria índice composto. A ordenação
    // é feita no cliente.
    const pagesRef = collection(db, "pages");
    const q = isAdmin
      ? query(pagesRef)
      : query(
          pagesRef,
          or(
            where("ownerId", "==", currentUser.uid),
            where("isPublic", "==", true),
          ),
        );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Page));
        setPages(sortPages(data));
        setLoading(false);
      },
      (err) => {
        console.error("Erro na busca de páginas:", err);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [currentUser, isAdmin, adminLoaded]);

  const createPage = useCallback(
    async (title: string = "", type: PageType = "document", templateData: any = {}) => {
      if (!currentUser) return null;
      const defaultTitles: Partial<Record<PageType, string>> = {
        board: "Novo Quadro",
        presentation: "Nova Apresentação",
        spreadsheet: "Nova Planilha",
        document: "Nova Anotação",
      };
      const docRef = await addDoc(collection(db, "pages"), {
        title: title || defaultTitles[type] || "Nova Página",
        type,
        ownerId: currentUser.uid,
        ownerName: currentUser.displayName || "Membro",
        isPublic: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        theme: "light",
        ...(type === "board"
          ? {
              tasks: templateData.tasks || {},
              columns: templateData.columns || {
                "col-1": { id: "col-1", title: "A Fazer", taskIds: [] },
                "col-2": { id: "col-2", title: "Em Andamento", taskIds: [] },
                "col-3": { id: "col-3", title: "Concluído", taskIds: [] },
              },
              columnOrder: templateData.columnOrder || ["col-1", "col-2", "col-3"],
            }
          : { content: templateData.content || "" }),
        ...(type === "presentation"
          ? {
              slides: templateData.slides || [
                {
                  id: `slide-${Date.now()}`,
                  title: "Novo slide",
                  body: "Descreva aqui as ideias principais.",
                  notes: "",
                  layout: "title" as const,
                  background: "aurora",
                },
              ],
            }
          : {}),
        ...(type === "spreadsheet"
          ? {
              sheet: toStoredSpreadsheet(
                templateData.sheet ?? createEmptySpreadsheet(),
              ),
            }
          : {}),
      });
      return docRef.id;
    },
    [currentUser],
  );

  const updatePage = useCallback(async (id: string, data: Partial<Page>) => {
    await updateDoc(doc(db, "pages", id), {
      ...data,
      updatedAt: serverTimestamp(),
    } as any);
  }, []);

  const deletePage = useCallback(async (id: string) => {
    await deleteDoc(doc(db, "pages", id));
  }, []);

  const visiblePages = useMemo(() => pages, [pages]);

  return {
    pages: visiblePages,
    loading: loading || !adminLoaded,
    isAdmin,
    userDisplayName: currentUser?.displayName || "Membro",
    createPage,
    updatePage,
    deletePage,
  };
}