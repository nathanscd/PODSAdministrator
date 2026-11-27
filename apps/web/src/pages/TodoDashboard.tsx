import {
  collection,
  onSnapshot,
  query,
  addDoc,
  serverTimestamp,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { useToast } from "../contexts/ToastContext";
import { useLang } from "../contexts/LangContext";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useTitle } from "../hooks/useTitle";
import { TrelloDashboard } from "../components/Todo/TrelloDashboard";

export default function TodoDashboard() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { t } = useLang();
  const { user } = useAuth();
  useTitle(`${t.sidebar.tasks} - PODS Administrator`);

  const createNewBoard = async () => {
    try {
      const docRef = await addDoc(collection(db, "pages"), {
        title: t.todoDashboard.newBoard,
        type: "board",
        ownerId: auth.currentUser?.uid,
        isPublic: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        tasks: {},
        columns: {
          "col-1": { id: "col-1", title: "A Fazer", taskIds: [] },
          "col-2": { id: "col-2", title: "Em Progresso", taskIds: [] },
          "col-3": { id: "col-3", title: "Concluído", taskIds: [] },
        },
        columnOrder: ["col-1", "col-2", "col-3"],
      });
      navigate(`/todo/${docRef.id}`);
      addToast(t.todoDashboard.createSuccess, "success");
    } catch (error) {
      console.error("Erro ao criar quadro:", error);
      addToast(t.todoDashboard.createError, "error");
    }
  };

  const deleteBoard = async (
    event: React.MouseEvent,
    pageId: string,
    pageTitle: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const confirmMsg = t.todoDashboard.confirmDelete.replace(
      "{title}",
      pageTitle,
    );
    if (!window.confirm(confirmMsg)) return;
    try {
      await deleteDoc(doc(db, "pages", pageId));
      addToast(t.todoDashboard.deleteSuccess, "success");
    } catch (error) {
      console.error("Erro ao excluir:", error);
      addToast(t.todoDashboard.deleteError, "error");
    }
  };

  return (
    <TrelloDashboard
      createNewBoard={createNewBoard}
      deleteBoard={deleteBoard}
    />
  );
}
