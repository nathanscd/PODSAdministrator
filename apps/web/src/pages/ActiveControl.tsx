"use client";

import { Plus, PackageCheck, Clock3, Radio, AlertCircle } from "lucide-react";
import { useAssets } from "../hooks/useAssets";
import { AssetCard } from "../components/Assets/AssetCard";
import { AssetFilters } from "../components/Assets/AssetFilters";
import { AssetModal } from "../components/Assets/AssetModal";
import { DeleteConfirmModal } from "../components/Assets/DeleteConfirmModal";
import { ReservationConfirmModal } from "../components/Assets/ReservationConfirmModal";
import PageTransition from "../components/PageTransition";
import { PageHero } from "../components/ui/page-hero";
import { Button } from "../components/ui/button";
import { MetricCard } from "../components/ui/metric-card";
import { Alert, AlertDescription, AlertTitle } from "../components/ui/alert";
import { EmptyState } from "../components/ui/empty-state";
import { useTitle } from "../hooks/useTitle";

export default function EquipmentControl() {
  useTitle("Gestão de Ativos - PODS Administrator");

  const {
    reservations,
    assets,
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
    chipOptions,
    loading,
    error,
    handleAddAsset,
    handleEditAsset,
    handleSaveAsset,
    handleDeleteAsset,
    handleRequestReservation,
    handleApproveReservation,
    filteredAssets,
    uniqueProjects,
    uniqueResponsaveis,
  } = useAssets();

  const pendingReservations = reservations.filter(
    (reservation) => reservation.status === "pending",
  ).length;
  const approvedReservations = reservations.filter(
    (reservation) => reservation.status === "approved",
  ).length;

  return (
    <PageTransition>
      <main className="min-h-screen bg-[var(--bg-app)] px-6 py-10 md:px-10">
        <div className="mx-auto w-full max-w-[1400px] space-y-7">
          <PageHero
            title="Gestão de Ativos"
            description="Controle e acompanhe amostras, equipamentos e reservas vinculadas à operação."
            icon={<PackageCheck className="h-6 w-6" />}
            actions={
              <Button onClick={handleAddAsset} className="gap-2">
                <Plus /> Adicionar ativo
              </Button>
            }
          />

          {notification && (
            <Alert
              variant={
                notification.type === "error" ? "destructive" : "default"
              }
            >
              {notification.type === "success" ? (
                <PackageCheck />
              ) : (
                <AlertCircle />
              )}
              <AlertTitle>
                {notification.type === "success"
                  ? "Operação concluída"
                  : "Não foi possível concluir"}
              </AlertTitle>
              <AlertDescription>{notification.message}</AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Erro de integração</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Ativos cadastrados"
              value={assets.length}
              icon={<PackageCheck />}
              period=""
            />
            <MetricCard
              title="Reservas pendentes"
              value={pendingReservations}
              icon={<Clock3 />}
              period=""
            />
            <MetricCard
              title="Reservas aprovadas"
              value={approvedReservations}
              icon={<Radio />}
              period=""
            />
            <MetricCard
              title="Resultados filtrados"
              value={filteredAssets.length}
              icon={<AlertCircle />}
              period=""
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <aside className="lg:col-span-3">
              <AssetFilters
                filters={filters}
                setFilters={setFilters}
                uniqueProjects={uniqueProjects}
                uniqueResponsaveis={uniqueResponsaveis}
              />
            </aside>

            <section className="space-y-4 lg:col-span-9">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-[var(--foreground)]">
                    Ativos
                  </h2>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {loading
                      ? "Sincronizando com Firebase..."
                      : `${filteredAssets.length} ${filteredAssets.length === 1 ? "ativo encontrado" : "ativos encontrados"}`}
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="grid gap-4">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-52 animate-pulse rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)]"
                    />
                  ))}
                </div>
              ) : filteredAssets.length === 0 ? (
                <EmptyState
                  icon={<PackageCheck />}
                  title="Nenhum ativo encontrado"
                  description={
                    assets.length === 0
                      ? "Cadastre o primeiro ativo para iniciar o controle."
                      : "Altere ou limpe os filtros para visualizar mais ativos."
                  }
                  primaryActionLabel={
                    assets.length === 0 ? "Adicionar ativo" : undefined
                  }
                  onPrimaryAction={
                    assets.length === 0 ? handleAddAsset : undefined
                  }
                />
              ) : (
                <div className="grid gap-4">
                  {filteredAssets.map((asset) => (
                    <AssetCard
                      key={asset.id}
                      asset={asset}
                      reservation={reservations.find(
                        (reservation) =>
                          reservation.assetId === asset.id &&
                          ["pending", "approved"].includes(reservation.status),
                      )}
                      onEdit={handleEditAsset}
                      onReserve={(id) => setShowReservationConfirm(id)}
                      onDelete={(id) => setShowDeleteConfirm(id)}
                      onApproveReservation={handleApproveReservation}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        <AssetModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          editingId={editingId}
          formData={formData}
          setFormData={setFormData}
          formErrors={formErrors}
          chipOptions={chipOptions}
          onSave={handleSaveAsset}
        />

        <DeleteConfirmModal
          isOpen={!!showDeleteConfirm}
          onClose={() => setShowDeleteConfirm(null)}
          onConfirm={() =>
            showDeleteConfirm && handleDeleteAsset(showDeleteConfirm)
          }
        />

        <ReservationConfirmModal
          isOpen={!!showReservationConfirm}
          onClose={() => setShowReservationConfirm(null)}
          onConfirm={() =>
            showReservationConfirm &&
            handleRequestReservation(showReservationConfirm)
          }
        />
      </main>
    </PageTransition>
  );
}
