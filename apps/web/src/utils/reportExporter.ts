import jsPDF from "jspdf";
import { ReportData } from "../types";

type RGB = [number, number, number];

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 18;
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK: RGB = [29, 29, 31];
const MUTED: RGB = [110, 110, 115];
const SOFT: RGB = [134, 134, 139];
const ACCENT: RGB = [255, 106, 0];
const PAPER: RGB = [255, 255, 255];
const CARD: RGB = [246, 246, 248];
const BORDER: RGB = [229, 229, 234];
const GREEN: RGB = [34, 197, 94];

export const downloadETLReport = (reportData: ReportData) => {
  if (!reportData) return;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let pageNumber = 1;

  const setFill = (color: RGB) => doc.setFillColor(color[0], color[1], color[2]);
  const setText = (color: RGB) => doc.setTextColor(color[0], color[1], color[2]);
  const setDraw = (color: RGB) => doc.setDrawColor(color[0], color[1], color[2]);

  const paintPage = () => {
    setFill(PAPER);
    doc.rect(0, 0, PAGE_W, PAGE_H, "F");
  };

  const footer = () => {
    setDraw(BORDER);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, PAGE_H - 14, PAGE_W - MARGIN, PAGE_H - 14);
    setText(SOFT);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("PODS Administrator", MARGIN, PAGE_H - 8);
    doc.text(reportData.date, PAGE_W / 2, PAGE_H - 8, { align: "center" });
    doc.text(String(pageNumber), PAGE_W - MARGIN, PAGE_H - 8, { align: "right" });
  };

  const newPage = () => {
    footer();
    doc.addPage();
    pageNumber += 1;
    paintPage();
  };

  const ensureSpace = (y: number, needed: number): number => {
    if (y + needed > PAGE_H - 22) {
      newPage();
      return 24;
    }
    return y;
  };

  const section = (label: string, y: number): number => {
    setText(ACCENT);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(label.toUpperCase(), MARGIN, y);
    setDraw(BORDER);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y + 3, PAGE_W - MARGIN, y + 3);
    return y + 12;
  };

  paintPage();

  // Cover
  setFill(ACCENT);
  doc.roundedRect(MARGIN, 22, 10, 10, 2, 2, "F");
  setText(INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("PODS ADMINISTRATOR", MARGIN + 14, 28.5);

  setText(SOFT);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("PESQUISA E INTELIGÊNCIA", MARGIN, 48);

  const titleLines = doc.splitTextToSize(reportData.theme, CONTENT_W);
  setText(INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(titleLines.length > 2 ? 30 : 36);
  let y = 64;
  titleLines.forEach((line: string) => {
    doc.text(line, MARGIN, y);
    y += titleLines.length > 2 ? 11 : 13;
  });

  setDraw(BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y + 4, PAGE_W - MARGIN, y + 4);

  setText(MUTED);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Gerado em ${reportData.date}`, MARGIN, y + 14);

  const cards = [
    { label: "MÉTRICAS", value: String(reportData.metrics.length) },
    { label: "COMPARATIVOS", value: String(reportData.comparisons.length) },
    { label: "INSIGHTS", value: String(reportData.insights.length) },
    { label: "FONTES", value: String(reportData.sources.length) },
  ];
  const cardW = (CONTENT_W - 9) / 4;
  cards.forEach((card, index) => {
    const cx = MARGIN + index * (cardW + 3);
    setFill(CARD);
    doc.roundedRect(cx, PAGE_H - 84, cardW, 32, 3, 3, "F");
    setText(ACCENT);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text(card.value, cx + cardW / 2, PAGE_H - 67, { align: "center" });
    setText(SOFT);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text(card.label, cx + cardW / 2, PAGE_H - 58, { align: "center" });
  });

  setText(SOFT);
  doc.setFontSize(8);
  doc.text("Relatório analítico gerado com apoio de pesquisa web e IA.", MARGIN, PAGE_H - 38);

  // Summary + metrics
  newPage();
  y = 24;
  y = section("Resumo executivo", y);
  const summary = reportData.summary || "Nenhum resumo disponível.";
  const summaryLines = doc.splitTextToSize(summary, CONTENT_W - 12);
  setFill(CARD);
  doc.roundedRect(MARGIN, y, CONTENT_W, summaryLines.length * 5.2 + 12, 3, 3, "F");
  setText(INK);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(summaryLines, MARGIN + 6, y + 8);

  y += summaryLines.length * 5.2 + 22;
  y = ensureSpace(y, 40);
  y = section("Métricas principais", y);

  const metricW = (CONTENT_W - 6) / 2;
  reportData.metrics.forEach((metric, index) => {
    if (index % 2 === 0) y = ensureSpace(y, 32);
    const cx = MARGIN + (index % 2) * (metricW + 6);
    setFill(CARD);
    doc.roundedRect(cx, y, metricW, 28, 3, 3, "F");
    setText(SOFT);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text(metric.label.toUpperCase(), cx + 5, y + 6.5);
    setText(INK);
    doc.setFontSize(16);
    doc.text(`${metric.value}${metric.unit ? ` ${metric.unit}` : ""}`, cx + 5, y + 15);
    if (metric.context) {
      setText(MUTED);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      const contextLines = doc.splitTextToSize(metric.context, metricW - 10);
      doc.text(contextLines.slice(0, 2), cx + 5, y + 21);
    }
    if (index % 2 === 1 || index === reportData.metrics.length - 1) y += 32;
  });

  // Comparisons
  if (reportData.comparisons.length > 0) {
    newPage();
    y = 24;
    y = section("Comparativos", y);

    reportData.comparisons.forEach((comparison) => {
      y = ensureSpace(y, 24);
      setText(INK);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(comparison.category, MARGIN, y);
      y += 5;

      setFill(CARD);
      doc.roundedRect(MARGIN, y, CONTENT_W, 7, 1.5, 1.5, "F");
      setText(SOFT);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.text("ITEM", MARGIN + 4, y + 4.6);
      doc.text("VALOR", MARGIN + 118, y + 4.6);
      doc.text("TENDÊNCIA", MARGIN + 150, y + 4.6);
      y += 8;

      comparison.items.forEach((item, itemIndex) => {
        y = ensureSpace(y, 9);
        if (itemIndex % 2 === 0) {
          setFill(CARD);
          doc.rect(MARGIN, y, CONTENT_W, 8, "F");
        }
        setText(INK);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(doc.splitTextToSize(item.name, 110)[0], MARGIN + 4, y + 5.2);
        doc.text(String(item.value), MARGIN + 118, y + 5.2);
        setText(item.trend?.toLowerCase().includes("alta") ? GREEN : MUTED);
        doc.text(String(item.trend || "—"), MARGIN + 150, y + 5.2);
        y += 8;
      });
      y += 10;
    });
  }

  // Insights
  if (reportData.insights.length > 0) {
    newPage();
    y = 24;
    y = section("Insights estratégicos", y);

    reportData.insights.forEach((insight) => {
      const lines = doc.splitTextToSize(insight.text, CONTENT_W - 12);
      const boxHeight = Math.max(20, lines.length * 5 + 15);
      y = ensureSpace(y, boxHeight + 6);
      setFill(CARD);
      doc.roundedRect(MARGIN, y, CONTENT_W, boxHeight, 3, 3, "F");
      setText(ACCENT);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.text(insight.type.toUpperCase(), MARGIN + 6, y + 7);
      setText(INK);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(lines, MARGIN + 6, y + 13);
      y += boxHeight + 6;
    });
  }

  // Sources
  if (reportData.sources.length > 0) {
    newPage();
    y = 24;
    y = section("Fontes consultadas", y);
    reportData.sources.forEach((source) => {
      y = ensureSpace(y, 8);
      setFill(ACCENT);
      doc.circle(MARGIN + 1.5, y + 1.5, 1, "F");
      setText(MUTED);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(doc.splitTextToSize(source, CONTENT_W - 8)[0], MARGIN + 6, y + 3);
      y += 8;
    });
  }

  footer();

  const fileName = reportData.theme
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);

  doc.save(`Report_ETL_${fileName || "relatorio"}.pdf`);
};
