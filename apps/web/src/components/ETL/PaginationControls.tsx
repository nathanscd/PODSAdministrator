import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../ui/button";

interface PaginationControlsProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

type PageItem = number | "ellipsis-start" | "ellipsis-end";

function pageItems(current: number, total: number): PageItem[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const items: PageItem[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) items.push("ellipsis-start");
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < total - 1) items.push("ellipsis-end");
  items.push(total);
  return items;
}

export function PaginationControls({ page, totalPages, total, onPageChange, disabled }: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2.5 sm:flex-row">
      <p className="text-xs text-[var(--text-secondary)]">
        Página <span className="font-semibold text-[var(--text-primary)]">{page}</span> de{" "}
        <span className="font-semibold text-[var(--text-primary)]">{totalPages}</span>
        <span className="mx-1.5 text-[var(--border-color)]">·</span>
        {total} itens
      </p>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft />
        </Button>

        {pageItems(page, totalPages).map((item) => {
          if (typeof item !== "number") {
            return (
              <span key={item} className="px-1.5 text-xs text-[var(--text-secondary)]">
                …
              </span>
            );
          }
          const active = item === page;
          return (
            <Button
              key={item}
              variant={active ? "default" : "ghost"}
              size="icon-sm"
              onClick={() => onPageChange(item)}
              disabled={disabled || active}
              aria-current={active ? "page" : undefined}
              aria-label={`Página ${item}`}
              className="min-w-8"
            >
              {item}
            </Button>
          );
        })}

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Próxima página"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
