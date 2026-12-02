import { useState, useEffect, useMemo } from "react";
import { Asset, Reservation, FilterOptions } from "../types";
import { db } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";

const EMPTY_FORM: Partial<Asset> = {
  numeroSerie: "",
  modelo: "",
  localizacao: "",
  responsavel: "",
  sistemaVinculado: "",
  tipoComunicacao: "outro",
  projeto: "",
  utility: "Água",
  periodoUsoInicial: "",
  periodoUsoFinal: "",
  acessorios: "",
  observacoes: "",
  chipVinculado: "",
};

export const useAssets = () => {
  const { user } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterOptions>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(
    null,
  );
  const [showReservationConfirm, setShowReservationConfirm] = useState<
    string | null
  >(null);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chipOptions, setChipOptions] = useState<
    Array<{ id: string; label: string }>
  >([]);
  const [formData, setFormData] = useState<Partial<Asset>>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    window.setTimeout(() => setNotification(null), 3500);
  };

  useEffect(() => {
    const unsubAssets = onSnapshot(
      collection(db, "assets"),
      (snapshot) => {
        setAssets(
          snapshot.docs.map(
            (item) => ({ ...item.data(), id: item.id }) as Asset,
          ),
        );
        setLoading(false);
        setError(null);
      },
      (snapshotError) => {
        setLoading(false);
        setError("Não foi possível carregar os ativos do Firebase.");
        console.error(snapshotError);
      },
    );

    const unsubReservations = onSnapshot(
      collection(db, "reservations"),
      (snapshot) => {
        setReservations(
          snapshot.docs.map(
            (item) => ({ ...item.data(), id: item.id }) as Reservation,
          ),
        );
      },
      (snapshotError) => {
        setError("Não foi possível carregar as reservas.");
        console.error(snapshotError);
      },
    );

    const unsubChips = onSnapshot(
      collection(db, "chips"),
      (snapshot) => {
        setChipOptions(
          snapshot.docs.map((item) => {
            const data = item.data();
            const value = String(
              data.iccid || data.numero || data.number || item.id,
            );
            const operator = String(
              data.operadora || data.operatorName || "Chip",
            );
            return { id: item.id, label: `${operator} - ${value}` };
          }),
        );
      },
      (snapshotError) => console.error(snapshotError),
    );

    return () => {
      unsubAssets();
      unsubReservations();
      unsubChips();
    };
  }, []);

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formData.numeroSerie?.trim())
      errors.numeroSerie = "Número de série obrigatório";
    if (!formData.modelo?.trim()) errors.modelo = "Modelo obrigatório";
    if (!formData.localizacao?.trim())
      errors.localizacao = "Localização obrigatória";
    if (!formData.responsavel?.trim())
      errors.responsavel = "Responsável obrigatório";
    if (!formData.sistemaVinculado?.trim())
      errors.sistemaVinculado = "Sistema vinculado obrigatório";
    if (!formData.projeto?.trim()) errors.projeto = "Projeto obrigatório";
    if (!formData.periodoUsoInicial?.trim())
      errors.periodoUsoInicial = "Data inicial obrigatória";
    if (!formData.periodoUsoFinal?.trim())
      errors.periodoUsoFinal = "Data final obrigatória";

    if (
      formData.periodoUsoInicial &&
      formData.periodoUsoFinal &&
      formData.periodoUsoFinal < formData.periodoUsoInicial
    ) {
      errors.periodoUsoFinal =
        "A data final não pode ser anterior à data inicial";
    }

    if (
      ["NB", "3G", "4G"].includes(formData.tipoComunicacao || "") &&
      !formData.chipVinculado?.trim()
    ) {
      errors.chipVinculado = "Chip obrigatório para este tipo de comunicação";
    }

    const duplicate = assets.find(
      (asset) =>
        asset.numeroSerie.trim().toLowerCase() ===
          formData.numeroSerie?.trim().toLowerCase() && asset.id !== editingId,
    );
    if (duplicate)
      errors.numeroSerie = "Já existe um ativo com este número de série";

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAddAsset = () => {
    setEditingId(null);
    setFormData({ ...EMPTY_FORM });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleEditAsset = (asset: Asset) => {
    setEditingId(asset.id);
    setFormData({ ...asset });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleSaveAsset = async () => {
    if (!validateForm()) return;

    try {
      if (editingId) {
        await updateDoc(doc(db, "assets", editingId), {
          ...formData,
          updatedAt: serverTimestamp(),
          updatedBy: user?.uid || null,
          updatedByName: user?.displayName || user?.email || "Usuário",
        });
        showNotification("success", "Ativo atualizado com sucesso");
      } else {
        await addDoc(collection(db, "assets"), {
          ...formData,
          dataCriacao: new Date().toISOString(),
          createdAt: serverTimestamp(),
          createdBy: user?.uid || null,
          createdByName: user?.displayName || user?.email || "Usuário",
        });
        showNotification("success", "Ativo cadastrado com sucesso");
      }
      setIsModalOpen(false);
    } catch (saveError) {
      console.error(saveError);
      showNotification(
        "error",
        "Erro ao salvar ativo. Verifique sua conexão e permissão.",
      );
    }
  };

  const handleDeleteAsset = async (id: string) => {
    try {
      await deleteDoc(doc(db, "assets", id));
      const linkedReservations = reservations.filter(
        (reservation) => reservation.assetId === id,
      );
      await Promise.all(
        linkedReservations.map((reservation) =>
          deleteDoc(doc(db, "reservations", reservation.id)),
        ),
      );
      setShowDeleteConfirm(null);
      showNotification("success", "Ativo removido com sucesso");
    } catch (deleteError) {
      console.error(deleteError);
      showNotification("error", "Erro ao remover ativo");
    }
  };

  const handleRequestReservation = async (assetId: string) => {
    const activeReservation = reservations.find(
      (reservation) =>
        reservation.assetId === assetId &&
        ["pending", "approved"].includes(reservation.status),
    );
    if (activeReservation) {
      showNotification(
        "error",
        "Este ativo já possui uma reserva ativa ou solicitação pendente",
      );
      return;
    }
    try {
      await addDoc(collection(db, "reservations"), {
        assetId,
        solicitanteId: user?.uid || null,
        solicitanteName: user?.displayName || user?.email || "Usuário",
        status: "pending",
        dataSolicitacao: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
      showNotification("success", "Solicitação de reserva enviada");
      setShowReservationConfirm(null);
    } catch (reservationError) {
      console.error(reservationError);
      showNotification("error", "Erro ao solicitar reserva");
    }
  };

  const handleApproveReservation = async (reservationId: string) => {
    try {
      await updateDoc(doc(db, "reservations", reservationId), {
        status: "approved",
        approvedAt: serverTimestamp(),
        approvedBy: user?.uid || null,
        approvedByName: user?.displayName || user?.email || "Usuário",
      });
      showNotification("success", "Reserva aprovada");
    } catch (approvalError) {
      console.error(approvalError);
      showNotification("error", "Erro ao aprovar reserva");
    }
  };

  const handleRejectReservation = async (reservationId: string) => {
    try {
      await updateDoc(doc(db, "reservations", reservationId), {
        status: "rejected",
        rejectedAt: serverTimestamp(),
        rejectedBy: user?.uid || null,
      });
      showNotification("success", "Solicitação recusada");
    } catch (rejectionError) {
      console.error(rejectionError);
      showNotification("error", "Erro ao recusar solicitação");
    }
  };

  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      if (filters.utility && asset.utility !== filters.utility) return false;
      if (
        filters.tipoComunicacao &&
        asset.tipoComunicacao !== filters.tipoComunicacao
      )
        return false;
      if (
        filters.projeto &&
        !asset.projeto?.toLowerCase().includes(filters.projeto.toLowerCase())
      )
        return false;
      if (
        filters.responsavel &&
        !asset.responsavel
          ?.toLowerCase()
          .includes(filters.responsavel.toLowerCase())
      )
        return false;
      if (filters.searchTerm) {
        const term = filters.searchTerm.toLowerCase();
        return [
          asset.numeroSerie,
          asset.modelo,
          asset.localizacao,
          asset.projeto,
        ].some((value) => value?.toLowerCase().includes(term));
      }
      return true;
    });
  }, [assets, filters]);

  const uniqueProjects = Array.from(
    new Set(assets.map((asset) => asset.projeto).filter(Boolean)),
  ).sort();
  const uniqueResponsaveis = Array.from(
    new Set(assets.map((asset) => asset.responsavel).filter(Boolean)),
  ).sort();

  return {
    assets,
    reservations,
    isModalOpen,
    setIsModalOpen,
    editingId,
    filters,
    setFilters,
    showDeleteConfirm,
    setShowDeleteConfirm,
    showReservationConfirm,
    setShowReservationConfirm,
    notification,
    formData,
    setFormData,
    formErrors,
    loading,
    error,
    handleAddAsset,
    handleEditAsset,
    handleSaveAsset,
    handleDeleteAsset,
    handleRequestReservation,
    handleApproveReservation,
    handleRejectReservation,
    filteredAssets,
    uniqueProjects,
    uniqueResponsaveis,
    chipOptions,
  };
};
