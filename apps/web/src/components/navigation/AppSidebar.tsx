import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Building2,
  Check,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  PanelLeft,
  Search,
  Settings,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useDashboard } from "../../hooks/useDashboard";
import { useNotifications, type AppNotification } from "../../hooks/useNotifications";
import { usePersistentState } from "../../hooks/usePersistentState";
import { useIsMobile } from "../../hooks/use-mobile";
import { cn } from "../../lib/utils";
import { timeAgo } from "../../utils/systemLogger";
import { APP_NAV_SECTIONS } from "./navConfig";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ScrollArea } from "../ui/scroll-area";
import { Sheet, SheetContent } from "../ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { SettingsModal } from "../SettingsModal";

const MIN_WIDTH = 84;
const MAX_WIDTH = 360;
const COMPACT_WIDTH = 84;
const DEFAULT_WIDTH = 272;
const COLLAPSE_THRESHOLD = 140;

type SearchItem = { label: string; path: string; description: string; keywords: string[]; category: string };
const searchCatalog: SearchItem[] = [
  { label: "Dashboard", path: "/", description: "Visão geral", keywords: ["home", "overview"], category: "Overview" },
  { label: "Tasks", path: "/todo", description: "Quadros e tarefas", keywords: ["todo", "kanban", "task"], category: "Tasks" },
  { label: "Task Tracker", path: "/task-tracker", description: "Acompanhamento de tarefas", keywords: ["tracker"], category: "Tracking" },
  { label: "Opportunities", path: "/opportunities", description: "Oportunidades", keywords: ["sales", "pipeline"], category: "Sales" },
  { label: "Reports", path: "/reports", description: "Relatórios", keywords: ["report"], category: "Reports" },
  { label: "AMI Win Loss Report", path: "/AMIWinLossReport", description: "Win/Loss", keywords: ["ami"], category: "Reports" },
  { label: "Workspace", path: "/workspace", description: "Workspace", keywords: ["workspace"], category: "Workspace" },
  { label: "Documentos", path: "/documentos", description: "Documentos e páginas", keywords: ["pages", "docs"], category: "Documentos" },
  { label: "Arquivos conectados", path: "/documents", description: "Arquivos conectados", keywords: ["files", "folders"], category: "Documentos" },
  { label: "Apresentações", path: "/apresentacoes", description: "Apresentações", keywords: ["slides"], category: "Workspace" },
  { label: "Planilhas", path: "/planilhas", description: "Planilhas", keywords: ["sheets"], category: "Workspace" },
  { label: "Pesquisa ETL", path: "/pesquisas", description: "Pesquisa ETL", keywords: ["etl", "search"], category: "Research" },
  { label: "Testbooks", path: "/testbooks", description: "Testbooks", keywords: ["tests"], category: "Knowledge" },
  { label: "Templates", path: "/templates", description: "Templates", keywords: ["templates"], category: "Workspace" },
  { label: "Settings", path: "/settings", description: "Configurações", keywords: ["settings"], category: "Settings" },
  { label: "Profile", path: "/profile", description: "Perfil", keywords: ["profile"], category: "Account" },
  { label: "Admin", path: "/admin", description: "Administração", keywords: ["admin", "users"], category: "Admin" },
  { label: "Sample Control", path: "/amostras", description: "Amostras", keywords: ["samples"], category: "Operations" },
  { label: "Equipment", path: "/tracking-equipments", description: "Equipamentos", keywords: ["equipment"], category: "Operations" },
  { label: "Chips", path: "/chips", description: "Chips", keywords: ["chips"], category: "Operations" },
  { label: "Change Log", path: "/changelog", description: "Changelog", keywords: ["updates"], category: "Overview" },
  { label: "Environments", path: "/ambients", description: "Ambientes", keywords: ["ambients"], category: "Operations" },
];

const normalizeText = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

function initials(name?: string | null) {
  return (name || "U").split(" ").filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function NavButton({
  active,
  collapsed,
  icon: Icon,
  label,
  onClick,
  to,
  badge,
}: {
  active?: boolean;
  collapsed: boolean;
  icon: any;
  label: string;
  onClick?: () => void;
  to?: string;
  badge?: React.ReactNode;
}) {
  const content = (
    <div
      className={cn(
        "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        active
          ? "bg-[var(--accent)]/10 text-[var(--accent)] shadow-sm ring-1 ring-[var(--accent)]/20"
          : "text-[var(--muted-foreground)] hover:bg-[var(--accent)]/8 hover:text-[var(--foreground)]",
        collapsed && "justify-center px-0",
      )}
    >
      <Icon className={cn("h-[18px] w-[18px] shrink-0", active && "text-[var(--accent)]")} />
      {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{label}</span>}
      {!collapsed && badge}
      {active && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[var(--accent)]" />}
    </div>
  );

  const inner = to ? (
    <NavLink to={to} onClick={onClick} className="block w-full" aria-current={active ? "page" : undefined}>
      {content}
    </NavLink>
  ) : (
    <button type="button" onClick={onClick} className="block w-full text-left">
      {content}
    </button>
  );

  if (!collapsed) return inner;
  return (
    <Tooltip>
      <TooltipTrigger className="block w-full">{inner}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10} className="font-medium">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function NotificationRow({
  item,
  onOpen,
  onMarkRead,
}: {
  item: AppNotification;
  onOpen: (item: AppNotification) => void;
  onMarkRead: (id: string) => void;
}) {
  return (
    <div
      className={cn(
        "group rounded-xl border border-[var(--border)]/70 bg-[var(--card)]/60 p-3 transition hover:border-[var(--accent)]/30 hover:bg-[var(--card)]",
        !item.read && item.origin === "personal" && "bg-[var(--accent)]/[0.03]",
      )}
    >
      <button type="button" onClick={() => onOpen(item)} className="w-full text-left">
        <div className="flex items-start gap-2">
          <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", item.read || item.origin === "system" ? "bg-transparent" : "bg-[var(--accent)]")} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
              <span className="shrink-0 text-[10px] text-[var(--muted-foreground)]">{item.createdAt ? timeAgo(item.createdAt) : ""}</span>
            </div>
            {item.description && <p className="mt-0.5 line-clamp-2 text-xs text-[var(--muted-foreground)]">{item.description}</p>}
          </div>
        </div>
      </button>
      {!item.read && item.origin === "personal" && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => onMarkRead(item.id)}
            className="text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--accent)]"
          >
            Marcar como lida
          </button>
        </div>
      )}
    </div>
  );
}

export function AppSidebar() {
  const isMobile = useIsMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, company, workspaces, activeWorkspace, setActiveWorkspace, logout } = useAuth();
  const { hasUnread } = useDashboard();
  const [persistedWidth, setPersistedWidth] = usePersistentState<number>("app.sidebar.width", DEFAULT_WIDTH);
  const [collapsed, setCollapsed] = usePersistentState<boolean>("app.sidebar.collapsed", false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mode, setMode] = useState<"nav" | "notifications">("nav");
  const [searchQuery, setSearchQuery] = useState("");
  const [notifTab, setNotifTab] = useState<"unread" | "read">("unread");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const resizingRef = useRef(false);

  const notificationsEnabled = mode === "notifications" || mobileOpen;
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications(notificationsEnabled || hasUnread);

  useEffect(() => { if (!isMobile) setMobileOpen(false); }, [isMobile]);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    const handler = () => { setMode("notifications"); if (isMobile) setMobileOpen(true); };
    window.addEventListener("app:open-notifications", handler as EventListener);
    return () => window.removeEventListener("app:open-notifications", handler as EventListener);
  }, [isMobile]);

  const width = collapsed ? COMPACT_WIDTH : Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, persistedWidth || DEFAULT_WIDTH));
  const isCompact = collapsed || width <= COLLAPSE_THRESHOLD;

  useEffect(() => {
    document.documentElement.style.setProperty("--app-sidebar-width", isMobile ? "0px" : `${width}px`);
  }, [width, isMobile]);

  const onResizeStart = (e: React.MouseEvent) => {
    if (isMobile || collapsed) return;
    resizingRef.current = true;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = width;
    const onMove = (ev: MouseEvent) => {
      if (!resizingRef.current) return;
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + (ev.clientX - startX)));
      setPersistedWidth(next);
      if (next <= COLLAPSE_THRESHOLD) setCollapsed(true);
    };
    const onUp = () => {
      resizingRef.current = false;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const searchResults = useMemo(() => {
    const q = normalizeText(searchQuery.trim());
    if (!q) return [];
    return searchCatalog.filter((item) => normalizeText(`${item.label} ${item.description} ${item.keywords.join(" ")}`).includes(q)).slice(0, 6);
  }, [searchQuery]);

  const openNotification = async (item: AppNotification) => {
    if (!item.read && item.origin === "personal") await markAsRead(item.id);
    if (item.link) navigate(item.link);
  };

  const unread = notifications.filter((n) => !n.read && n.origin === "personal");
  const read = notifications.filter((n) => n.read || n.origin === "system");

  const asideStyle = { width };
  const navContent = (
    <div className="flex h-full min-h-0 flex-col bg-[var(--sidebar)] text-[var(--sidebar-foreground)]">
      <div className={cn("flex h-14 items-center border-b border-[var(--sidebar-border)] px-3", isCompact ? "justify-center" : "justify-between")}>
        {!isCompact && (
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-black">P</div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight">PODS</p>
              <p className="truncate text-[10px] text-[var(--muted-foreground)]">Administrator</p>
            </div>
          </div>
        )}
        <div className={cn("flex items-center gap-1", isCompact && "flex-col")}> 
          {!isMobile && (
            <Button variant="ghost" size="icon-sm" className="rounded-lg text-[var(--muted-foreground)]" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? "Expandir sidebar" : "Recolher sidebar"}>
              {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            </Button>
          )}
          {isMobile && (
            <Button variant="ghost" size="icon-sm" className="rounded-lg" onClick={() => setMobileOpen(false)} aria-label="Fechar menu"><X className="h-4 w-4" /></Button>
          )}
        </div>
      </div>

      {!isCompact && mode === "nav" && (
        <div className="px-3 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Buscar ou ir para..." className="h-9 rounded-xl bg-[var(--background)]/60 pl-8 pr-8 text-xs" />
            {searchQuery && <button type="button" onClick={() => setSearchQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"><X className="h-3.5 w-3.5" /></button>}
          </div>
          {searchQuery && searchResults.length > 0 && (
            <div className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--popover)] p-1 shadow-lg">
              {searchResults.map((item) => (
                <button key={item.path} type="button" onClick={() => { navigate(item.path); setSearchQuery(""); }} className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left hover:bg-[var(--muted)]">
                  <span className="text-xs font-semibold">{item.label}</span>
                  <span className="text-[11px] text-[var(--muted-foreground)]">{item.description}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="px-2 pt-3">
        <NavButton
          collapsed={isCompact}
          icon={Bell}
          label="Notificações"
          active={mode === "notifications"}
          onClick={() => setMode((m) => (m === "notifications" ? "nav" : "notifications"))}
          badge={!isCompact && unreadCount > 0 ? <span className="ml-auto rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-foreground)]">{unreadCount}</span> : undefined}
        />
        {isCompact && unreadCount > 0 && <div className="mx-auto mt-1 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
      </div>

      <ScrollArea className="flex-1 min-h-0 px-2 py-3">
        {mode === "notifications" ? (
          <div className="space-y-3 px-1">
            {!isCompact && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold">Notificações</h2>
                    <p className="text-[11px] text-[var(--muted-foreground)]">{unreadCount} não lida{unreadCount !== 1 ? "s" : ""}</p>
                  </div>
                  <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={() => markAllAsRead()} disabled={unreadCount === 0}>Marcar todas</Button>
                </div>
                <div className="flex gap-1 rounded-lg bg-[var(--muted)]/50 p-1">
                  {(["unread", "read"] as const).map((tab) => (
                    <button key={tab} type="button" onClick={() => setNotifTab(tab)} className={cn("flex-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition", notifTab === tab ? "bg-[var(--background)] text-[var(--foreground)] shadow-sm" : "text-[var(--muted-foreground)]")}>
                      {tab === "unread" ? `Não lidas (${unread.length})` : `Lidas (${read.length})`}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="space-y-2">
              {(isCompact ? notifications : notifTab === "unread" ? unread : read).length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border)] px-3 py-8 text-center text-xs text-[var(--muted-foreground)]">{isCompact ? "Sem notificações" : "Nenhuma notificação por aqui."}</div>
              ) : (
                (isCompact ? notifications.slice(0, 8) : notifTab === "unread" ? unread : read).map((item) => (
                  <NotificationRow key={item.id} item={item} onOpen={openNotification} onMarkRead={markAsRead} />
                ))
              )}
            </div>
            {isCompact && <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => { setCollapsed(false); setMode("notifications"); }}>Ver todas</Button>}
          </div>
        ) : (
          <nav className="space-y-4">
            {APP_NAV_SECTIONS.map((section) => (
              <div key={section.id}>
                {!isCompact && <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted-foreground)]/70">{section.label}</p>}
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const active = item.to === "/" ? location.pathname === "/" : location.pathname === item.to || location.pathname.startsWith(item.to + "/");
                    return <NavButton key={item.id} to={item.to} collapsed={isCompact} icon={item.icon} label={item.label} active={active} onClick={() => isMobile && setMobileOpen(false)} />;
                  })}
                </div>
              </div>
            ))}
          </nav>
        )}
      </ScrollArea>

      <div className="mt-auto space-y-1 border-t border-[var(--sidebar-border)] p-2">
        {mode === "notifications" && (
          <NavButton collapsed={isCompact} icon={PanelLeft} label="Voltar à navegação" onClick={() => setMode("nav")} />
        )}
        <NavButton collapsed={isCompact} icon={Settings} label="Configurações" onClick={() => setSettingsOpen(true)} />
        {!isCompact && (company || activeWorkspace) && (
          <div className="rounded-xl border border-[var(--border)]/70 bg-[var(--background)]/40 px-3 py-2">
            <div className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]"><Building2 className="h-3.5 w-3.5" /><span className="truncate">{company?.name || "Empresa"}</span></div>
            {workspaces.length > 1 ? (
              <select value={activeWorkspace?.id || ""} onChange={(e) => { const ws = workspaces.find((w) => w.id === e.target.value) || null; setActiveWorkspace(ws); }} className="mt-1 w-full rounded-md border border-[var(--border)] bg-transparent px-2 py-1 text-xs outline-none">
                {workspaces.map((ws) => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
              </select>
            ) : activeWorkspace ? <p className="mt-1 truncate text-xs font-medium">{activeWorkspace.name}</p> : null}
          </div>
        )}
        <div className={cn("flex items-center gap-2 rounded-xl p-2", !isCompact && "hover:bg-[var(--accent)]/8")}> 
          <button type="button" onClick={() => navigate("/profile")} className={cn("flex min-w-0 flex-1 items-center gap-2 text-left", isCompact && "justify-center")}>
            <Avatar className="h-8 w-8 ring-1 ring-[var(--border)]">
              <AvatarImage src={(user as any)?.photoURL || (user as any)?.photoUrl || undefined} />
              <AvatarFallback className="bg-[var(--accent)]/15 text-[var(--accent)] text-[11px] font-bold">{initials((user as any)?.displayName || (user as any)?.name)}</AvatarFallback>
            </Avatar>
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{(user as any)?.displayName || (user as any)?.name || "Usuário"}</p>
                <p className="truncate text-[11px] text-[var(--muted-foreground)]">{(user as any)?.email || "Conta"}</p>
              </div>
            )}
          </button>
          {!isCompact && (
            <Button variant="ghost" size="icon-sm" className="shrink-0 rounded-lg text-[var(--muted-foreground)] hover:text-red-500" onClick={async () => { await logout(); navigate("/login"); }} aria-label="Sair">
              <LogOut className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  const sidebar = (
    <aside
      style={isMobile ? undefined : asideStyle}
      className={cn(
        "relative z-[7000] flex h-full shrink-0 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] transition-[width] duration-200 ease-out",
        isMobile && "w-full border-r-0",
      )}
    >
      {navContent}
      {!isMobile && !collapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Redimensionar sidebar"
          tabIndex={0}
          onMouseDown={onResizeStart}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setPersistedWidth((w) => Math.max(MIN_WIDTH, (w || DEFAULT_WIDTH) - 12));
            if (e.key === "ArrowRight") { setCollapsed(false); setPersistedWidth((w) => Math.min(MAX_WIDTH, (w || DEFAULT_WIDTH) + 12)); }
          }}
          className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize touch-none hover:bg-[var(--accent)]/20 focus-visible:bg-[var(--accent)]/25"
        />
      )}
    </aside>
  );

  return (
    <TooltipProvider delay={120}>
      {isMobile ? (
        <>
          <div className="fixed inset-x-0 top-0 z-[7000] flex h-14 items-center gap-2 border-b border-[var(--border)] bg-[var(--background)]/95 px-3 backdrop-blur">
            <Button variant="ghost" size="icon-sm" onClick={() => setMobileOpen(true)} aria-label="Abrir menu"><PanelLeft className="h-5 w-5" /></Button>
            <span className="text-sm font-semibold">PODSAdministrator</span>
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" onClick={() => { setMode("notifications"); setMobileOpen(true); }} aria-label="Notificações" className="relative">
                <Bell className="h-4 w-4" />
                {(hasUnread || unreadCount > 0) && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
              </Button>
            </div>
          </div>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" showCloseButton={false} className="w-[min(88vw,22rem)] p-0 sm:max-w-none">
              {sidebar}
            </SheetContent>
          </Sheet>
        </>
      ) : (
        <div className="fixed inset-y-0 left-0 z-[7000]">{sidebar}</div>
      )}
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </TooltipProvider>
  );
}





