"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BriefcaseBusiness,
  Loader2,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { Opportunity } from "../types";
import { useAuth } from "../contexts/AuthContext";
import { useOptions } from "../hooks/useOptions";
import { useOpportunityForm } from "../hooks/useOpportunityForm";
import { useLang } from "../contexts/LangContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "./ui/drawer";
import {
  BasicInfoSection,
  SpecsSection,
  MetricsSection,
  AdditionalInfoSection,
} from "./Opportunities/OpportunityFormSections";

interface Props {
  opp: Opportunity;
  onUpdate: (id: string, updates: Partial<Opportunity>) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
  allOpportunities: Opportunity[];
}

export default function OpportunityForm({
  opp,
  onUpdate,
  onClose,
  onDelete,
}: Props) {
  const { t } = useLang();
  const { isAdmin } = useAuth();
  const { optionsMap, addOption, removeOption, renameOption } = useOptions();
  const {
    formData,
    isSaving,
    hasChanges,
    handleChange,
    handleNumberChange,
    manualSave,
  } = useOpportunityForm(opp, onUpdate);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const tryClose = () => (hasChanges ? setShowUnsavedModal(true) : onClose());
  const discardAndClose = () => {
    setShowUnsavedModal(false);
    onClose();
  };
  const saveAndClose = () => {
    manualSave();
    onClose();
  };

  const commonProps = {
    formData,
    handleChange,
    optionsMap,
    addOption,
    removeOption,
    renameOption,
    isAdmin,
  };

  return (
    <>
      <Drawer
        open
        onOpenChange={(open) => {
          if (!open) tryClose();
        }}
        swipeDirection="right"
      >
        <DrawerContent
          className="
            h-dvh w-[min(94vw,48rem)] max-w-3xl
            flex flex-col gap-0 overflow-visible p-0
            border-l border-[var(--border-color)]
            bg-[var(--card-bg)]
            data-[swipe-axis=x]:h-dvh
            data-[swipe-axis=x]:w-[min(94vw,48rem)]
            data-[swipe-axis=x]:max-w-3xl
            data-[swipe-axis=x]:rounded-l-2xl
            data-[swipe-axis=x]:rounded-r-none
            shadow-[-24px_0_80px_-32px_rgba(15,23,42,0.35)]
          "
        >
          <DrawerHeader className="shrink-0 border-b border-[var(--border-color)] px-5 py-4 text-left md:px-7">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-color)]/15 bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
                  <BriefcaseBusiness className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className="rounded-md border-[var(--border-color)] text-[10px] text-[var(--text-secondary)]"
                    >
                      Opportunity
                    </Badge>
                    {hasChanges && (
                      <Badge
                        variant="outline"
                        className="rounded-md border-amber-500/20 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-400"
                      >
                        Unsaved
                      </Badge>
                    )}
                  </div>
                  <DrawerTitle className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)]">
                    Edit opportunity
                  </DrawerTitle>
                  <DrawerDescription className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                    {opp.id}
                  </DrawerDescription>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  onClick={manualSave}
                  disabled={!hasChanges || isSaving}
                  size="sm"
                  className="gap-2 rounded-lg"
                >
                  {isSaving ? <Loader2 className="animate-spin" /> : <Save />}
                  {isSaving ? "Saving" : "Save"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={tryClose}
                  className="size-9 rounded-lg"
                  aria-label="Close opportunity editor"
                >
                  <X />
                </Button>
              </div>
            </div>
          </DrawerHeader>

          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            data-lenis-prevent
          >
            <div className="mx-auto w-full max-w-[44rem] space-y-6 px-5 py-7 md:px-8 md:py-8">
              <div className="space-y-2">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Opportunity name
                </label>
                <Input
                  value={formData.description || ""}
                  placeholder="Untitled opportunity"
                  onChange={(event) =>
                    handleChange("description", event.target.value)
                  }
                  className="h-12 border-transparent bg-transparent px-0 text-2xl font-semibold tracking-tight text-[var(--text-primary)] shadow-none outline-none placeholder:text-[var(--text-secondary)]/35 focus-visible:border-transparent focus-visible:ring-0 md:text-3xl"
                />
              </div>

              <div className="space-y-6">
                <BasicInfoSection {...commonProps} />
                <SpecsSection {...commonProps} />
                <MetricsSection
                  {...commonProps}
                  handleNumberChange={handleNumberChange}
                />
                <AdditionalInfoSection {...commonProps} />
              </div>

              <div className="border-t border-[var(--border-color)] pt-6">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDeleteModal(true)}
                  className="text-[var(--danger-color,#dc2626)] hover:bg-[var(--danger-color,#dc2626)]/10 hover:text-[var(--danger-color,#dc2626)]"
                >
                  <Trash2 /> Delete permanently
                </Button>
              </div>
            </div>
          </div>

          <DrawerFooter className="border-t border-[var(--border-color)] bg-[var(--card-bg)] px-5 py-3 md:px-7">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-secondary)]">
                {isSaving
                  ? "Saving changes…"
                  : hasChanges
                    ? "Changes waiting to be saved"
                    : "All changes saved"}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={tryClose}>
                  Close
                </Button>
                <Button
                  size="sm"
                  onClick={manualSave}
                  disabled={!hasChanges || isSaving}
                >
                  {isSaving ? <Loader2 className="animate-spin" /> : <Save />}
                  Save
                </Button>
              </div>
            </div>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <AlertDialog open={showUnsavedModal} onOpenChange={setShowUnsavedModal}>
        <AlertDialogContent className="bg-[var(--card-bg)]">
          <AlertDialogHeader>
            <AlertDialogMedia>
              <AlertTriangle className="text-amber-500" />
            </AlertDialogMedia>
            <AlertDialogTitle>Unsaved changes</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved changes. Save them before leaving or discard this
              edit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={discardAndClose}>
              Discard
            </AlertDialogCancel>
            <AlertDialogAction onClick={saveAndClose}>
              Save & leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <AlertDialogContent className="bg-[var(--card-bg)]">
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 className="text-[var(--danger-color,#dc2626)]" />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete opportunity?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The opportunity will be permanently
              removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setShowDeleteModal(false);
                onDelete(opp.id);
              }}
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
