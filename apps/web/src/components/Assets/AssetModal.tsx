import React from "react";
import { X } from "lucide-react";
import { Asset, CommunicationType, UtilityType } from "../../types";
import { mockOrcaSystems } from "./mockData";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Card } from "../ui/card";

interface AssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingId: string | null;
  formData: Partial<Asset>;
  setFormData: (data: Partial<Asset>) => void;
  formErrors: Record<string, string>;
  chipOptions: Array<{ id: string; label: string }>;
  onSave: () => void;
}

export const AssetModal: React.FC<AssetModalProps> = ({
  isOpen,
  onClose,
  editingId,
  formData,
  setFormData,
  formErrors,
  chipOptions,
  onSave,
}) => {
  if (!isOpen) return null;

  const fieldClass = "h-9";

  const field = (label: string, errorKey: string, control: React.ReactNode) => (
    <div className="space-y-2">
      <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
        {label}
      </label>
      {control}
      {formErrors[errorKey] && (
        <p className="text-xs text-[var(--danger-color,#dc2626)]">
          {formErrors[errorKey]}
        </p>
      )}
    </div>
  );

  const selectClass =
    "h-9 w-full rounded-lg border border-[var(--border-color)] bg-[var(--card-bg)] px-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent-color)] focus:ring-2 focus:ring-[var(--accent-color)]/20";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <Card className="max-h-[92vh] w-full max-w-3xl overflow-hidden border-[var(--border-color)] bg-[var(--card-bg)] py-0 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              {editingId ? "Editar ativo" : "Novo ativo"}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Cadastre as informações de identificação e uso.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X />
          </Button>
        </div>

        <div className="max-h-[calc(92vh-145px)] overflow-y-auto px-6 py-5">
          <div className="grid gap-5 md:grid-cols-2">
            {field(
              "Número de série *",
              "numeroSerie",
              <Input
                className={fieldClass}
                value={formData.numeroSerie || ""}
                onChange={(event) =>
                  setFormData({ ...formData, numeroSerie: event.target.value })
                }
                aria-invalid={!!formErrors.numeroSerie}
              />,
            )}
            {field(
              "Modelo *",
              "modelo",
              <Input
                className={fieldClass}
                value={formData.modelo || ""}
                onChange={(event) =>
                  setFormData({ ...formData, modelo: event.target.value })
                }
                aria-invalid={!!formErrors.modelo}
              />,
            )}
            {field(
              "Localização *",
              "localizacao",
              <Input
                className={fieldClass}
                value={formData.localizacao || ""}
                onChange={(event) =>
                  setFormData({ ...formData, localizacao: event.target.value })
                }
                aria-invalid={!!formErrors.localizacao}
              />,
            )}
            {field(
              "Responsável *",
              "responsavel",
              <Input
                className={fieldClass}
                value={formData.responsavel || ""}
                onChange={(event) =>
                  setFormData({ ...formData, responsavel: event.target.value })
                }
                aria-invalid={!!formErrors.responsavel}
              />,
            )}

            {field(
              "Sistema vinculado *",
              "sistemaVinculado",
              <select
                className={selectClass}
                value={formData.sistemaVinculado || ""}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    sistemaVinculado: event.target.value,
                  })
                }
              >
                <option value="">Selecione um sistema</option>
                {mockOrcaSystems.map((system) => (
                  <option key={system.id} value={system.nome}>
                    {system.nome}
                  </option>
                ))}
              </select>,
            )}
            {field(
              "Tipo de comunicação",
              "tipoComunicacao",
              <select
                className={selectClass}
                value={formData.tipoComunicacao || "outro"}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    tipoComunicacao: event.target.value as CommunicationType,
                  })
                }
              >
                <option value="NB">NB-IoT</option>
                <option value="3G">3G</option>
                <option value="4G">4G</option>
                <option value="outro">Outro</option>
              </select>,
            )}

            {field(
              "Projeto *",
              "projeto",
              <Input
                className={fieldClass}
                value={formData.projeto || ""}
                onChange={(event) =>
                  setFormData({ ...formData, projeto: event.target.value })
                }
                aria-invalid={!!formErrors.projeto}
              />,
            )}
            {field(
              "Utility",
              "utility",
              <select
                className={selectClass}
                value={formData.utility || "Água"}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    utility: event.target.value as UtilityType,
                  })
                }
              >
                <option value="Água">Água</option>
                <option value="Energia">Energia</option>
                <option value="Gás">Gás</option>
                <option value="Saneamento">Saneamento</option>
                <option value="Telecomunicações">Telecomunicações</option>
              </select>,
            )}

            {field(
              "Data inicial *",
              "periodoUsoInicial",
              <Input
                type="date"
                className={fieldClass}
                value={formData.periodoUsoInicial || ""}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    periodoUsoInicial: event.target.value,
                  })
                }
              />,
            )}
            {field(
              "Data final *",
              "periodoUsoFinal",
              <Input
                type="date"
                className={fieldClass}
                min={formData.periodoUsoInicial || undefined}
                value={formData.periodoUsoFinal || ""}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    periodoUsoFinal: event.target.value,
                  })
                }
              />,
            )}

            {["NB", "3G", "4G"].includes(formData.tipoComunicacao || "") && (
              <div className="md:col-span-2">
                {field(
                  "Vincular chip *",
                  "chipVinculado",
                  <select
                    className={selectClass}
                    value={formData.chipVinculado || ""}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        chipVinculado: event.target.value,
                      })
                    }
                  >
                    <option value="">Selecione um chip</option>
                    {chipOptions.map((chip) => (
                      <option key={chip.id} value={chip.label}>
                        {chip.label}
                      </option>
                    ))}
                  </select>,
                )}
              </div>
            )}

            <div className="md:col-span-2 space-y-2">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Acessórios
              </label>
              <Input
                value={formData.acessorios || ""}
                onChange={(event) =>
                  setFormData({ ...formData, acessorios: event.target.value })
                }
                placeholder="Antena, suporte, cabos..."
              />
            </div>

            <div className="md:col-span-2 space-y-2">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Observações
              </label>
              <textarea
                value={formData.observacoes || ""}
                onChange={(event) =>
                  setFormData({ ...formData, observacoes: event.target.value })
                }
                rows={3}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)] focus:ring-2 focus:ring-[var(--accent-color)]/20"
                placeholder="Informações adicionais..."
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-color)] px-6 py-4 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={onSave}>
            {editingId ? "Salvar alterações" : "Cadastrar ativo"}
          </Button>
        </div>
      </Card>
    </div>
  );
};
