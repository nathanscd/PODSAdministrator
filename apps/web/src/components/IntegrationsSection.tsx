import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Building2, Check, Cloud, Loader2 } from "lucide-react";
import {
  disconnect as apiDisconnect,
  getConnectionStatus,
  SharePointApiError,
  startOAuth,
  type ConnectionStatus,
} from "../services/sharepointApi";
import { useToast } from "../contexts/ToastContext";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./ui/alert-dialog";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import { Skeleton } from "./ui/skeleton";
import { Switch } from "./ui/switch";
import { SettingsGroup, SettingsRow, SettingsSection } from "./SettingsModal";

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

const STATUS_LOAD_ERROR =
  "Não foi possível carregar o status da conexão. Tente novamente.";
const START_ERROR =
  "Não foi possível iniciar a conexão com a Microsoft. Tente novamente.";
const DISCONNECT_ERROR = "Não foi possível desconectar. Tente novamente.";
const DISCONNECT_SUCCESS = "Conta Microsoft desconectada.";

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
    return (
      <AlertTriangle size={14} className="text-destructive" aria-hidden="true" />
    );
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
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [unconfigured, setUnconfigured] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectFailed, setDisconnectFailed] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setUnconfigured(false);
    setLoadFailed(false);
    setStatus(null);
    setAccountEmail(null);
    setLastSync(null);
    try {
      const data = await getConnectionStatus();
      const rawStatus = data.status;
      setStatus(
        typeof rawStatus === "string" && ALLOWED_STATUSES.includes(rawStatus)
          ? (rawStatus as ConnectionStatus)
          : null
      );
      setEnabled(data.enabled === true);
      setAccountEmail(readText(data.accountEmail));
      setLastSync(readText(data.lastSuccessfulSyncAt));
    } catch (error) {
      setStatus(null);
      setEnabled(false);
      if (
        error instanceof SharePointApiError &&
        error.code === "integration_unconfigured"
      ) {
        setUnconfigured(true);
      } else {
        setLoadFailed(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleStart = useCallback(async () => {
    setStarting(true);
    setStartFailed(false);
    try {
      const authorizationUrl = await startOAuth();
      window.location.assign(authorizationUrl);
    } catch {
      setStartFailed(true);
      addToast(START_ERROR, "error");
    } finally {
      setStarting(false);
    }
  }, [addToast]);

  const handleDisconnect = useCallback(async () => {
    setDisconnecting(true);
    setDisconnectFailed(false);
    try {
      await apiDisconnect();
      setDisconnectOpen(false);
      await loadStatus();
      addToast(DISCONNECT_SUCCESS, "success");
    } catch {
      setDisconnectFailed(true);
      addToast(DISCONNECT_ERROR, "error");
    } finally {
      setDisconnecting(false);
    }
  }, [addToast, loadStatus]);

  const meta = status === null ? UNKNOWN_META : STATUS_META[status];
  const showIdentity =
    status === "connected" || status === "syncing" || status === "problems";

  const connectButton = (
    <Button
      variant="default"
      size="sm"
      className="min-h-11"
      disabled={starting}
      aria-busy={starting}
      onClick={() => void handleStart()}
    >
      {starting ? "Conectando conta Microsoft…" : "Conectar conta Microsoft"}
    </Button>
  );

  const disconnectButton = (disabled = false) => (
    <AlertDialog open={disconnectOpen} onOpenChange={setDisconnectOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 text-destructive"
            disabled={disabled || disconnecting}
          />
        }
      >
        Desconectar conta Microsoft
      </AlertDialogTrigger>
      <AlertDialogContent className="p-5">
        <AlertDialogHeader>
          <AlertDialogTitle>Desconectar conta Microsoft?</AlertDialogTitle>
          <AlertDialogDescription className="text-xs">
            Isso remove apenas as credenciais desta integração. Os documentos já
            sincronizados e a autoria original serão preservados.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="bg-transparent mt-3">
          <AlertDialogCancel variant="secondary" disabled={disconnecting}>
            Manter conexão
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => void handleDisconnect()}
            disabled={disconnecting}
          >
            Desconectar conta Microsoft
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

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
          ) : loadFailed ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-foreground">{STATUS_LOAD_ERROR}</p>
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
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-muted-foreground">
                Não foi possível determinar o status desta conexão.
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
          ) : status === "disabled" ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Integração desativada. Ative a integração para conectar uma conta
                Microsoft.
              </p>
              <div className="flex flex-wrap items-start gap-2">{connectButton}</div>
            </div>
          ) : status === "disconnected" ? (
            <div className="space-y-3">
              <Cloud size={24} className="text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-foreground">Nenhuma conta conectada</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Conecte sua conta Microsoft para sincronizar documentos com o
                SharePoint. Documentos já sincronizados permanecem disponíveis.
              </p>
              {startFailed && (
                <p className="text-xs text-destructive font-medium">{START_ERROR}</p>
              )}
              <div className="flex flex-wrap items-start gap-2">{connectButton}</div>
            </div>
          ) : status === "problems" ? (
            <div className="space-y-3">
              <Alert variant="destructive">
                <AlertTriangle aria-hidden="true" />
                <AlertTitle>Conexão com SharePoint expirada ou revogada</AlertTitle>
                <AlertDescription>
                  A conexão com o SharePoint expirou ou foi revogada. Conecte
                  novamente para continuar. A autoria dos documentos já
                  sincronizados não será alterada.
                </AlertDescription>
              </Alert>
              {showIdentity && accountEmail && (
                <p className="text-sm text-foreground truncate" title={accountEmail}>
                  Conectado como {accountEmail}
                </p>
              )}
              <div className="flex flex-wrap items-start gap-2">
                {connectButton}
                {disconnectButton(true)}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {showIdentity && accountEmail && (
                <p className="text-sm text-foreground truncate" title={accountEmail}>
                  Conectado como {accountEmail}
                </p>
              )}
              {showIdentity && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {formatSync(lastSync)}
                </p>
              )}
              {status === "syncing" && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Sincronização em andamento. A desconexão estará disponível ao
                  concluir.
                </p>
              )}
              <div className="flex flex-wrap items-start gap-2">
                {disconnectButton(status === "syncing")}
              </div>
              {disconnectFailed && (
                <div className="flex flex-col items-start gap-2">
                  <p className="text-xs text-destructive font-medium">
                    {DISCONNECT_ERROR}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    disabled={disconnecting}
                    onClick={() => void handleDisconnect()}
                  >
                    Repetir desconexão da conta Microsoft
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </SettingsGroup>
    </SettingsSection>
  );
}
