import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../contexts/AuthContext";

export interface AppNotification {
  id: string;
  origin: "personal" | "system";
  title: string;
  description: string;
  type: string;
  link?: string;
  read: boolean;
  createdAt?: any;
  senderId?: string;
  senderName?: string;
  recipientId?: string;
}

export function useNotifications(enabled = true) {
  const { user } = useAuth();
  const [personal, setPersonal] = useState<AppNotification[]>([]);
  const [system, setSystem] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!enabled || !user) {
      setPersonal([]);
      return;
    }

    const q = query(
      collection(db, "notifications"),
      where("recipientId", "==", user.uid),
      orderBy("createdAt", "desc"),
      limit(50),
    );

    return onSnapshot(
      q,
      (snapshot) => {
        setPersonal(
          snapshot.docs.map((d) => {
            const data = d.data() as any;
            return {
              id: d.id,
              origin: "personal",
              title: data.title || "Notificação",
              description: data.description || data.message || "",
              type: data.type || "info",
              link: data.link || undefined,
              read: data.read === true,
              createdAt: data.createdAt,
              senderId: data.senderId,
              senderName: data.senderName,
              recipientId: data.recipientId,
            } satisfies AppNotification;
          }),
        );
      },
      (error) => console.error("useNotifications personal error", error),
    );
  }, [enabled, user]);

  useEffect(() => {
    if (!enabled) {
      setSystem([]);
      return;
    }

    const q = query(
      collection(db, "app_versions"),
      orderBy("releaseDate", "desc"),
      limit(1),
    );

    return onSnapshot(
      q,
      (snapshot) => {
        setSystem(
          snapshot.docs.map((d) => {
            const data = d.data() as any;
            return {
              id: `version-${d.id}`,
              origin: "system",
              title: `Atualização do sistema v${data.version || ""}`.trim(),
              description:
                "Uma nova versão do sistema foi publicada. Clique para ver o changelog.",
              type: "system",
              link: "/changelog",
              read: false,
              createdAt: data.releaseDate,
            } satisfies AppNotification;
          }),
        );
      },
      (error) => console.error("useNotifications system error", error),
    );
  }, [enabled]);

  const notifications = useMemo(() => {
    return [...personal, ...system].sort((a, b) => {
      const aTime = a.createdAt?.seconds || 0;
      const bTime = b.createdAt?.seconds || 0;
      return bTime - aTime;
    });
  }, [personal, system]);

  const unreadCount = personal.filter((n) => !n.read).length;

  const markAsRead = async (id: string) => {
    const target = personal.find((n) => n.id === id);
    if (!target || target.read) return;
    await updateDoc(doc(db, "notifications", id), { read: true });
  };

  const markAllAsRead = async () => {
    const unread = personal.filter((n) => !n.read);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, "notifications", n.id), { read: true }));
    await batch.commit();
  };

  return { notifications, unreadCount, markAsRead, markAllAsRead };
}
