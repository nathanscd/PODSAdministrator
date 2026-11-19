import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Building2, Check, Cloud, Loader2 } from "lucide-react";
import { auth } from "../firebase";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import { Skeleton } from "./ui/skeleton";
import { Switch } from "./ui/switch";
import { SettingsGroup, SettingsRow, SettingsSection } from "./SettingsModal";

type ConnectionStatus =
  | "disabled"
  | "disconnected"
  | "connected"
  | "syncing"
  | "problems";

type StatusResponse = {
  enabled?: unknown;
  status?: unknown;
  accountEmail?: unknown;
  lastSuccessfulSyncAt?: unknown;
};

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

const ALLOWED_STATUSES: readonly string[] = [
  "disabled",
  "disconnected",
  "connected",
  "syncing",
  "problems",
];

const STATUS_META: Record<
  ConnectionStatus,
  { label: string; variant: BadgeVariant }
> = {
  disabled: { label: "Desativada", variant: "secondary" },
  disconnected: { label: "Desconectada", variant: "outline" },
  connected: { label: "Conectada", variant: "secondary" },
  syncing: { label: "Sincronizando", variant: "secondary" },
  problems: { label: "Atenção necessária", variant: "destructive" },
};

const UNKNOWN_META: { label: string; variant: BadgeVariant } = {
  label: "Status indisponível",
  variant: "outline",
};

function StatusIcon({ status }: { status: ConnectionStatus | null }) {
  if (status === "connected") {
    return (
      <Check size={14} className="text-muted-foreground" aria-hidden="true" />
    );
  }
  if (status === "syncing") {
    return <Loader2 size={14} className="animate-spin" aria-hidden="true" />;
  }
  if (status === "problems") {
    return <AlertTriangle size={14} className="text-destructive" aria-hidden="true" />;
  }
  return null;
}

function readText(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return value.trim();
}

function formatSync(value: string | null): string {
  if (!value) return "Última sincronização: ainda não houve";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Última sincronização: ainda não houve";
  }
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return `Última sincronização: ${formatted}`;
}

export default function IntegrationsSection() {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [unconfigured, setUnconfigured] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    const baseUrl = readText(import.meta.env.VITE_SHAREPOINT_FUNCTIONS_URL);
    setLoading(true);
    setFailed(false);
    setUnconfigured(false);

    if (!baseUrl) {
      setStatus(null);
      setEnabled(false);
      setUnconfigured(true);
      setLoading(false);
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setStatus(null);
      setEnabled(false);
      setFailed(true);
      setLoading(false);
      return;
    }

    try {
      const idToken = await currentUser.getIdToken();
      const endpoint = `${baseUrl.replace(/\/+$/, "")}/sharepoint_connection_status`;
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("status_request_failed");

      const data = (await response.json()) as StatusResponse;
      const rawStatus = data.status;
      setStatus(
        typeof rawStatus === "string" && ALLOWED_STATUSES.includes(rawStatus)
          ? (rawStatus as ConnectionStatus)
          : null
      );
      setEnabled(data.enabled === true);
      setAccountEmail(readText(data.accountEmail));
      setLastSync(readText(data.lastSuccessfulSyncAt));
    } catch {
      setStatus(null);
      setAccountEmail(null);
      setLastSync(null);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const meta = status === null ? UNKNOWN_META : STATUS_META[status];
  const showIdentity =
    status === "connected" || status === "syncing" || status === "problems";

  return (
    <SettingsSection
      title="Integrações"
      description="Gerencie as conexões com serviços externos."
    >
      <SettingsGroup>
        <SettingsRow
          title={
            <span className="flex items-center gap-4">
              <span
                className="h-10 w-10 shrink-0 rounded-xl bg-muted border border-border flex items-center justify-center"
                aria-hidden="true"
              >
                <Building2 size={20} className="text-muted-foreground" />
              </span>
              <span className="text-lg font-semibold leading-tight">
                Microsoft SharePoint
              </span>
            </span>
          }
          description="Armazene e sincronize documentos usando sua conta Microsoft."
          control={
            <div className="flex items-center gap-2">
              {loading ? (
                <Skeleton className="h-4 w-24" />
              ) : (
                <Badge variant={meta.variant} className="gap-1 text-[11px]">
                  <StatusIcon status={status} />
                  {meta.label}
                </Badge>
              )}
              <Switch
                checked={enabled}
                disabled
                aria-label="Ativar integração Microsoft SharePoint"
              />
            </div>
          }
        />

        <Separator className="bg-border/50" />

        <div className="p-4 space-y-2" aria-live="polite">
          {loading ? (
            <div className="space-y-2">
              <span className="text-xs text-muted-foreground">
                Carregando status da conexão…
              </span>
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-56" />
            </div>
          ) : unconfigured ? (
            <p className="text-sm text-muted-foreground leading-relaxed">
              Integração não configurada. Defina a URL da função de status do
              SharePoint para exibir o estado da conexão.
            </p>
          ) : failed ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-foreground">
                Não foi possível carregar o status da conexão. Tente novamente.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="min-h-11"
                onClick={() => void loadStatus()}
              >
                Recarregar status da conexão
              </Button>
            </div>
          ) : status === null ? (
            <p className="text-sm text-muted-foreground">
              Não foi possível determinar o status desta conexão.
            </p>
          ) : status === "disabled" ? (
            <p className="text-sm text-muted-foreground">
              Integração desativada. Ative a integração para conectar uma conta
              Microsoft.
            </p>
          ) : status === "disconnected" ? (
            <div className="space-y-2">
              <Cloud size={24} className="text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-foreground">Nenhuma conta conectada</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Conecte sua conta Microsoft para sincronizar documentos com o
                SharePoint. Documentos já sincronizados permanecem disponíveis.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {showIdentity && accountEmail && (
                <p
                  className="text-sm text-foreground truncate"
                  title={accountEmail}
                >
                  Conectado como {accountEmail}
                </p>
              )}
              {showIdentity && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {formatSync(lastSync)}
                </p>
              )}
              {status === "problems" && (
                <p className="text-xs text-destructive leading-relaxed">
                  A conexão com o SharePoint expirou ou foi revogada. Conecte
                  novamente para continuar. A autoria dos documentos já
                  sincronizados não será alterada.
                </p>
              )}
            </div>
          )}
        </div>
      </SettingsGroup>
    </SettingsSection>
  );
}
