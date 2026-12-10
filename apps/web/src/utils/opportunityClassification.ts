import type { Opportunity } from "../types";

export type OpportunityResult = "win" | "loss" | "open";

export const normalizeOpportunityText = (value?: string | null): string =>
  String(value || "")
    .trim()
    .toLowerCase();

export const isOpportunityWin = (
  stage?: string | null,
  status?: string | null,
): boolean => {
  const normalizedStage = normalizeOpportunityText(stage);
  const normalizedStatus = normalizeOpportunityText(status);
  return [
    "post sales",
    "pós-venda",
    "pós venda",
    "won",
    "ganho",
    "bom",
    "good",
  ].some(
    (value) =>
      normalizedStage.includes(value) || normalizedStatus.includes(value),
  );
};

export const isOpportunityLoss = (
  stage?: string | null,
  status?: string | null,
): boolean => {
  const normalizedStage = normalizeOpportunityText(stage);
  const normalizedStatus = normalizeOpportunityText(status);
  return [
    "archived",
    "arquivo",
    "lost",
    "perdido",
    "cancel",
    "ruim",
    "bad",
  ].some(
    (value) =>
      normalizedStage.includes(value) || normalizedStatus.includes(value),
  );
};

export const isOpportunityOpen = (
  stage?: string | null,
  status?: string | null,
): boolean =>
  !isOpportunityWin(stage, status) && !isOpportunityLoss(stage, status);

export const getOpportunityResult = (
  opportunity: Opportunity,
): OpportunityResult => {
  if (isOpportunityWin(opportunity.businessStages, opportunity.status))
    return "win";
  if (isOpportunityLoss(opportunity.businessStages, opportunity.status))
    return "loss";
  return "open";
};
