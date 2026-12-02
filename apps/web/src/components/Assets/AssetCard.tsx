import React from "react";
import { Clock3, Edit2, MapPin, Trash2, Cpu, CalendarDays } from "lucide-react";
import { Asset, Reservation } from "../../types";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

interface AssetCardProps {
  asset: Asset;
  reservation?: Reservation;
  onEdit: (asset: Asset) => void;
  onReserve: (id: string) => void;
  onDelete: (id: string) => void;
  onApproveReservation: (id: string) => void;
}

export const AssetCard: React.FC<AssetCardProps> = ({
  asset,
  reservation,
  onEdit,
  onReserve,
  onDelete,
  onApproveReservation,
}) => {
  const isPending = reservation?.status === "pending";
  const isApproved = reservation?.status === "approved";

  return (
    <Card className="border-[var(--border-color)]/70 bg-[var(--card-bg)] shadow-[var(--shadow-subtle)] transition-all hover:border-[var(--accent-color)]/50">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-[var(--border-color)]/60 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
            <Cpu className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <CardTitle className="truncate text-[var(--text-primary)]">
              {asset.modelo}
            </CardTitle>
            <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
              {asset.numeroSerie}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <Badge variant="outline">{asset.tipoComunicacao}</Badge>
          <Badge
            variant="outline"
            className="border-[var(--accent-color)]/30 text-[var(--accent-color)]"
          >
            {asset.utility}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <InfoItem
            label="Localização"
            value={asset.localizacao}
            icon={<MapPin />}
          />
          <InfoItem label="Responsável" value={asset.responsavel} />
          <InfoItem label="Projeto" value={asset.projeto} />
          <InfoItem label="Sistema" value={asset.sistemaVinculado} />
        </div>

        {asset.chipVinculado && (
          <div className="rounded-lg border border-[var(--border-color)]/60 bg-[var(--bg-app)]/60 px-3.5 py-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Chip vinculado
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
              {asset.chipVinculado}
            </p>
          </div>
        )}

        <div className="flex items-center gap-2 rounded-lg border border-[var(--border-color)]/60 px-3.5 py-3 text-sm text-[var(--text-secondary)]">
          <CalendarDays className="h-4 w-4 text-[var(--accent-color)]" />
          <span>{asset.periodoUsoInicial}</span>
          <span>até</span>
          <span>{asset.periodoUsoFinal}</span>
        </div>

        {asset.observacoes && (
          <p className="rounded-lg border border-[var(--border-color)]/60 bg-[var(--bg-app)]/40 px-3.5 py-3 text-sm text-[var(--text-secondary)]">
            {asset.observacoes}
          </p>
        )}

        {isPending && reservation && (
          <div className="flex flex-col gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <Clock3 className="h-4 w-4" />
              <div>
                <p className="text-sm font-semibold">
                  Solicitação de reserva pendente
                </p>
                <p className="text-xs opacity-80">
                  Solicitante: {reservation.solicitanteName}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="greenlight"
              onClick={() => onApproveReservation(reservation.id)}
            >
              Aprovar
            </Button>
          </div>
        )}

        {isApproved && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <Clock3 className="h-4 w-4" /> Reserva aprovada
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 border-t border-[var(--border-color)]/60 pt-4 sm:grid-cols-3">
          <Button variant="outline" onClick={() => onEdit(asset)}>
            <Edit2 /> Editar
          </Button>
          <Button
            variant="secondary"
            onClick={() => onReserve(asset.id)}
            disabled={isPending || isApproved}
          >
            <Clock3 />{" "}
            {isPending ? "Pendente" : isApproved ? "Reservado" : "Reservar"}
          </Button>
          <Button variant="destructive" onClick={() => onDelete(asset.id)}>
            <Trash2 /> Remover
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

function InfoItem({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
        {label}
      </p>
      <p
        className="mt-1 truncate text-sm font-medium text-[var(--text-primary)]"
        title={value}
      >
        {value}
      </p>
    </div>
  );
}
