import { useState, useEffect, useMemo } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
  addDoc,
  updateDoc,
  doc,
  deleteDoc,
  serverTimestamp,
  getDocs,
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { logAction } from "../utils/systemLogger";
import type { Opportunity } from "../types";
import { useLang } from "../contexts/LangContext";
import { useNavigate } from "react-router-dom";
import {
  isOpportunityLoss,
  isOpportunityOpen,
  isOpportunityWin,
} from "../utils/opportunityClassification";

export type ReportTeamMember = {
  id: string;
  name: string;
  email: string;
  photoURL?: string;
  technicalSalesGroup?: string;
};

export const useAMIReport = () => {
  const { isAdmin, userGroup, user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const { t } = useLang();

  const [data, setData] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teamUsers, setTeamUsers] = useState<ReportTeamMember[]>([]);

  // Filter state — dimensions and result scope
  const [filterState, setFilterState] = useState<{
    year: string;
    product: string;
    ecosystem: string;
    utility: string;
    country: string;
    kam: string;
    technicalSalesGroup: string;
    result: string;
  }>({
    year: "2026",
    product: "all",
    ecosystem: "all",
    utility: "all",
    country: "all",
    kam: "all",
    technicalSalesGroup: "all",
    result: "all",
  });

  // Load opportunities via onSnapshot (D-11)
  useEffect(() => {
    let q;
    if (isAdmin && user) {
      q = query(collection(db, "opportunities"));
    } else if (user) {
      // D-10: ownerId scoping for non-admin users
      q = query(
        collection(db, "opportunities"),
        where("ownerId", "==", user.uid),
      );
    } else {
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as Opportunity,
        );
        setData(docs);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error(err);
        setError(err.message);
        setLoading(false);
        addToast("Erro ao carregar oportunidades.", "error");
      },
    );
    return unsubscribe;
  }, [isAdmin, user]);

  // Year partition: yearStart == ano (D-02, no cross-year duplication)
  const data2026 = useMemo(
    () => data.filter((o) => Number(o.yearStart) === 2026),
    [data],
  );
  const data2025 = useMemo(
    () => data.filter((o) => Number(o.yearStart) === 2025),
    [data],
  );

  // Win/Loss/Open classification shared with the rest of the application
  const normalizeString = (str?: string) =>
    String(str || "")
      .trim()
      .toLowerCase();

  const isWin = (stage?: string, status?: string) =>
    isOpportunityWin(stage, status);

  const isLoss = (stage?: string, status?: string) =>
    isOpportunityLoss(stage, status);

  const isOpen = (stage?: string, status?: string) =>
    isOpportunityOpen(stage, status);

  // Parse quantity safely
  const parseQty = (value: unknown) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  };

  // Clamp progress to 0-100 (D-12)
  const clampProgress = (value: number) => Math.max(0, Math.min(100, value));

  // Apply dimension filters; year is handled as an explicit selected dataset
  const applyFilters = useMemo(
    () => (opps: Opportunity[]) => {
      const {
        product,
        ecosystem,
        utility,
        country,
        kam,
        technicalSalesGroup,
        result,
      } = filterState;
      return opps.filter((opportunity) => {
        const matchProduct =
          product === "all" ||
          String(opportunity.product || "")
            .toLowerCase()
            .includes(product.toLowerCase());
        const matchEcosystem =
          ecosystem === "all" ||
          String(opportunity.ecosystem || "")
            .toLowerCase()
            .includes(ecosystem.toLowerCase());
        const matchUtility =
          utility === "all" ||
          String(opportunity.utility || "")
            .toLowerCase()
            .includes(utility.toLowerCase());
        const matchCountry =
          country === "all" ||
          String(opportunity.country || "")
            .toLowerCase()
            .includes(country.toLowerCase());
        const matchKam =
          kam === "all" ||
          String(opportunity.kam || "")
            .toLowerCase()
            .includes(kam.toLowerCase());
        const matchGroup =
          technicalSalesGroup === "all" ||
          String(opportunity.technicalSalesGroup || "")
            .toLowerCase()
            .includes(technicalSalesGroup.toLowerCase());
        const resultValue = isWin(
          opportunity.businessStages,
          opportunity.status,
        )
          ? "win"
          : isLoss(opportunity.businessStages, opportunity.status)
            ? "loss"
            : "open";
        const matchResult = result === "all" || resultValue === result;
        return (
          matchProduct &&
          matchEcosystem &&
          matchUtility &&
          matchCountry &&
          matchKam &&
          matchGroup &&
          matchResult
        );
      });
    },
    [filterState, isWin, isLoss],
  );

  const filtered2026 = useMemo(
    () => applyFilters(data2026),
    [data2026, applyFilters],
  );
  const filtered2025 = useMemo(
    () => applyFilters(data2025),
    [data2025, applyFilters],
  );

  const selectedData = useMemo(() => {
    if (filterState.year === "2025") return filtered2025;
    if (filterState.year === "all") return [...filtered2025, ...filtered2026];
    return filtered2026;
  }, [filterState.year, filtered2025, filtered2026]);

  // Compute metrics with division-by-zero guards (D-12)
  const computeMetrics = useMemo(
    () => (opps: Opportunity[]) => {
      const total = opps.length;
      const open = opps.filter((o) =>
        isOpen(o.businessStages, o.status),
      ).length;
      const closed = opps.filter(
        (o) => !isOpen(o.businessStages, o.status),
      ).length;
      const wins = opps.filter((o) => isWin(o.businessStages, o.status)).length;
      const losses = opps.filter((o) =>
        isLoss(o.businessStages, o.status),
      ).length;
      const winRate = closed > 0 ? (wins / closed) * 100 : 0;
      const openQty = opps
        .filter((o) => isOpen(o.businessStages, o.status))
        .reduce((sum, o) => sum + parseQty(o.quantity), 0);
      const wonQty = opps
        .filter((o) => isWin(o.businessStages, o.status))
        .reduce((sum, o) => sum + parseQty(o.quantity), 0);
      const coverage = new Set(
        opps.map((o) => String(o.utility || "Unknown").trim()).filter(Boolean),
      ).size;
      const countries = new Set(
        opps.map((o) => String(o.country || "Unknown").trim()).filter(Boolean),
      ).size;
      const homologated = opps.filter((o) => o.homologated).length;
      const homologationRate = total > 0 ? (homologated / total) * 100 : 0;
      const avgProgress =
        total > 0
          ? clampProgress(
              opps.reduce((sum, o) => sum + clampProgress(o.progress || 0), 0) /
                total,
            )
          : 0;
      return {
        total,
        open,
        closed,
        wins,
        losses,
        winRate,
        openQty,
        wonQty,
        coverage,
        countries,
        homologationRate,
        avgProgress,
      };
    },
    [],
  );

  const metrics2026 = useMemo(
    () => computeMetrics(filtered2026),
    [filtered2026, computeMetrics],
  );
  const metrics2025 = useMemo(
    () => computeMetrics(filtered2025),
    [filtered2025, computeMetrics],
  );

  // Derived datasets for charts/tables
  const active2026 = useMemo(
    () => filtered2026.filter((o) => isOpen(o.businessStages, o.status)),
    [filtered2026],
  );
  const winLoss2026 = useMemo(
    () => filtered2026.filter((o) => !isOpen(o.businessStages, o.status)),
    [filtered2026],
  );
  const active2025 = useMemo(
    () => filtered2025.filter((o) => isOpen(o.businessStages, o.status)),
    [filtered2025],
  );
  const winLoss2025 = useMemo(
    () => filtered2025.filter((o) => !isOpen(o.businessStages, o.status)),
    [filtered2025],
  );

  // Aggregation helper
  const getAggregatedData = (opps: Opportunity[], key: keyof Opportunity) => {
    const counts = opps.reduce((acc: Record<string, number>, opp) => {
      const val = String(opp[key] || "Unknown").trim();
      acc[val] = (acc[val] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  };

  // Chart datasets (2026 only for Sections 2-4)
  const businessStageData = useMemo(
    () => getAggregatedData(active2026, "businessStages"),
    [active2026],
  );
  const ecosystemData = useMemo(
    () => getAggregatedData(active2026, "ecosystem"),
    [active2026],
  );
  const utilitiesCountData = useMemo(
    () => getAggregatedData(active2026, "utility"),
    [active2026],
  );
  const countryData = useMemo(
    () => getAggregatedData(active2026, "country").slice(0, 8),
    [active2026],
  );

  // Priority data
  const priorityData = useMemo(() => {
    const order = ["Crítica", "Alta", "Média", "Baixa"];
    const counts: Record<string, number> = {};
    active2026.forEach((o) => {
      const p = String(o.priority || "Não definida").trim() || "Não definida";
      counts[p] = (counts[p] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort(
        (a, b) =>
          (order.indexOf(a.name) === -1 ? 99 : order.indexOf(a.name)) -
          (order.indexOf(b.name) === -1 ? 99 : order.indexOf(b.name)),
      );
  }, [active2026]);

  // Top open opportunities (sorted by priority weight + quantity)
  const topOpenOpportunities = useMemo(() => {
    const weight = (p?: string) =>
      (({ Crítica: 4, Alta: 3, Média: 2, Baixa: 1 }) as Record<string, number>)[
        String(p || "")
      ] || 0;
    return [...active2026]
      .sort(
        (a, b) =>
          weight(b.priority) - weight(a.priority) ||
          parseQty(b.quantity) - parseQty(a.quantity),
      )
      .slice(0, 10);
  }, [active2026]);

  // Recent closed opportunities (sorted by yearEnd desc)
  const recentClosedOpportunities = useMemo(() => {
    return [...winLoss2026]
      .sort(
        (a, b) =>
          parseQty(b.yearEnd) - parseQty(a.yearEnd) ||
          String(a.utility || "").localeCompare(String(b.utility || "")),
      )
      .slice(0, 8);
  }, [winLoss2026]);

  // Attention table: open opportunities flagged by days since last discussion + progress
  const attentionTable = useMemo(() => {
    const referenceDate = new Date();
    const daysSince = (dateStr: string) => {
      if (!dateStr) return null;
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return null;
      return Math.floor(
        (referenceDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24),
      );
    };
    return active2026
      .map((o) => ({
        ...o,
        daysSinceLastDiscussion: daysSince(o.lastCustomerDiscussion),
        clampedProgress: clampProgress(o.progress || 0),
      }))
      .sort((a, b) => {
        const pa =
          { Crítica: 4, Alta: 3, Média: 2, Baixa: 1 }[
            String(a.priority || "") as keyof {
              Crítica: number;
              Alta: number;
              Média: number;
              Baixa: number;
            }
          ] || 0;
        const pb =
          { Crítica: 4, Alta: 3, Média: 2, Baixa: 1 }[
            String(b.priority || "") as keyof {
              Crítica: number;
              Alta: number;
              Média: number;
              Baixa: number;
            }
          ] || 0;
        if (pb !== pa) return pb - pa;
        return (a.clampedProgress || 0) - (b.clampedProgress || 0);
      })
      .slice(0, 12);
  }, [active2026]);

  // Filter setters
  const setFilter = (key: string, value: string) => {
    setFilterState((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilterState({
      year: "2026",
      product: "all",
      ecosystem: "all",
      utility: "all",
      country: "all",
      kam: "all",
      technicalSalesGroup: "all",
      result: "all",
    });
  };

  // CRUD operations (preserved from original)
  const createOpportunity = async () => {
    if (!auth.currentUser) return alert(t.opp.messages.loginRequired);
    const assignedGroup = isAdmin ? "" : userGroup || t.opp.unassigned;

    const newOppData: Omit<Opportunity, "id"> = {
      description: t.opp.newOpportunity,
      technicalSalesGroup: assignedGroup,
      utility: "",
      files: "",
      yearStart: new Date().getFullYear(),
      yearEnd: new Date().getFullYear() + 1,
      hqInterface: "",
      kam: "",
      status: "Draft",
      product: "",
      priority: "Média",
      businessStages: "Prospecção",
      reasonWinLoss: "",
      quantity: 0,
      scp: 0,
      remember: "",
      homologated: false,
      reasonHomologated: "",
      country: "Brasil",
      ecosystem: "",
      progress: 0,
      lastCustomerDiscussion: new Date().toISOString().split("T")[0],
      observation: "",
      competitors: "",
      productTeam: "",
      salesManagement: "",
      ownerId: auth.currentUser.uid,
    };
    try {
      const docRef = await addDoc(collection(db, "opportunities"), newOppData);
      logAction("Criou Oportunidade", "Nova Oportunidade");
      addToast(t.opp.messages.createdSuccess, "success");
      return { id: docRef.id, ...newOppData };
    } catch (error) {
      console.error(error);
      addToast(t.opp.messages.createdError, "error");
      return null;
    }
  };

  const updateOpp = async (id: string, updates: Partial<Opportunity>) => {
    try {
      setData((prev) =>
        prev.map((o) => (o.id === id ? { ...o, ...updates } : o)),
      );
      await updateDoc(doc(db, "opportunities", id), updates);
      addToast(t.opp.messages.updatedSuccess, "success");
    } catch (error) {
      addToast(t.opp.messages.updatedError, "error");
    }
  };

  const deleteOpp = async (id: string) => {
    if (confirm(t.opp.messages.confirmDelete)) {
      try {
        const oppToDelete = data.find((o) => o.id === id);
        await deleteDoc(doc(db, "opportunities", id));
        logAction("Excluiu Oportunidade", oppToDelete?.description || id);
        addToast(t.opp.messages.deletedSuccess, "info");
      } catch (error) {
        addToast(t.opp.messages.deletedError, "error");
      }
    }
  };

  const handleOpenNotes = async (opp: Opportunity) => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, "pages"),
      where("linkedOpportunityId", "==", opp.id),
      where("ownerId", "==", auth.currentUser.uid),
    );
    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) {
      navigate(`/page/${querySnapshot.docs[0].id}`);
    } else {
      try {
        const newPage = {
          title: `Notes: ${opp.description}`,
          content: `<h1>${opp.description}</h1><p>Notes regarding this opportunity...</p>`,
          ownerId: auth.currentUser.uid,
          updatedAt: serverTimestamp(),
          linkedOpportunityId: opp.id,
        };
        const docRef = await addDoc(collection(db, "pages"), newPage);
        logAction("Criou Nota de Oportunidade", opp.description);
        addToast(t.opp.messages.noteCreated, "success");
        navigate(`/page/${docRef.id}`);
      } catch (error) {
        addToast(t.opp.messages.noteError, "error");
      }
    }
  };

  // PDF export (existing jsPDF+html2canvas pattern as fallback, D-07)
  const handleExportPDF = async () => {
    addToast(
      "Exportação via PDF programada — use Imprimir para saída A4.",
      "info",
    );
  };

  // Team users subscription (real data via onSnapshot)
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
      const users = snapshot.docs.map((item) => {
        const value = item.data() as {
          displayName?: string;
          name?: string;
          email?: string;
          photoURL?: string;
          photoUrl?: string;
          technicalSalesGroup?: string;
        };
        return {
          id: item.id,
          name: value.displayName || value.name || "Usuário",
          email: value.email || "Sem e-mail",
          photoURL: value.photoURL || value.photoUrl || undefined,
          technicalSalesGroup: value.technicalSalesGroup,
        };
      });
      users.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      setTeamUsers(users);
    });
    return unsubscribe;
  }, []);

  return {
    // Raw data
    data,
    data2026,
    data2025,
    selectedData,
    teamUsers,
    // Filtered data
    filtered2026,
    filtered2025,
    filterState,
    setFilter,
    resetFilters,
    // Metrics (D-12 edge guards)
    metrics2026,
    metrics2025,
    // Derived datasets (2026 for Sections 2-4)
    active2026,
    winLoss2026,
    active2025,
    winLoss2025,
    // Chart datasets
    businessStageData,
    ecosystemData,
    utilitiesCountData,
    countryData,
    priorityData,
    // Tables
    topOpenOpportunities,
    recentClosedOpportunities,
    attentionTable,
    // Classification helpers (D-04)
    isWin,
    isLoss,
    isOpen,
    // Lifecycle
    loading,
    error,
    // CRUD
    createOpportunity,
    updateOpp,
    deleteOpp,
    handleOpenNotes,
    handleExportPDF,
    // Lang
    t,
  };
};
