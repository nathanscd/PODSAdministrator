import type { PointerEvent } from "react";

interface PodsCardProps {
  teamUsers: {
    id: string;
    name: string;
    photoURL?: string;
  }[];
}

const MAX_PHOTOS = 9;
const MAX_TILT = 5; // graus — sutil, no estilo Apple

/**
 * Distribui N fotos em linhas para que o mosaico sempre preencha o card
 * inteiro, sem espaços vazios. Ex.: 5 → [3, 2] | 7 → [4, 3] | 9 → [3, 3, 3]
 */
function getRowLayout(count: number): number[] {
  if (count <= 0) return [];

  const rowCount = count <= 3 ? 1 : count <= 8 ? 2 : 3;
  const base = Math.floor(count / rowCount);
  const extra = count % rowCount;

  return Array.from({ length: rowCount }, (_, i) => base + (i < extra ? 1 : 0));
}

export function PodsCard({ teamUsers }: PodsCardProps) {
  const photos = teamUsers
    .filter((member) => Boolean(member.photoURL))
    .slice(0, MAX_PHOTOS);

  const rows = getRowLayout(photos.length);
  const memberCount = teamUsers.length;

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();

    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;

    card.style.setProperty("--rx", `${((0.5 - y) * MAX_TILT * 2).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${((x - 0.5) * MAX_TILT * 2).toFixed(2)}deg`);
    card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    const card = event.currentTarget;
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  };

  return (
    <div className="h-full w-full [perspective:1000px]">
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          backgroundImage:
            "linear-gradient(145deg, var(--accent-color) 0%, var(--color-bg) 100%)",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif",
        }}
        className="
          group relative isolate
          h-full min-h-[180px] w-full
          overflow-hidden rounded-[28px]
          shadow-[0_1px_2px_rgba(0,0,0,0.08),0_12px_24px_-6px_rgba(0,0,0,0.18),0_32px_64px_-16px_rgba(0,0,0,0.22)]
          transition-[transform,box-shadow] duration-200
          ease-[cubic-bezier(0.22,1,0.36,1)]
          [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))_scale(var(--s,1))]
          hover:[--s:1.015]
          hover:shadow-[0_2px_4px_rgba(0,0,0,0.08),0_20px_36px_-8px_rgba(0,0,0,0.24),0_48px_90px_-20px_rgba(0,0,0,0.3)]
          will-change-transform
          motion-reduce:transform-none motion-reduce:transition-none
        "
      >
        {/* Mosaico de fotos — estático, preenche o card inteiro (estilo Fluent) */}
        {rows.length > 0 && (
          <div className="absolute inset-0 z-0 flex flex-col gap-0.5">
            {rows.map((columns, rowIndex) => {
              const start = rows
                .slice(0, rowIndex)
                .reduce((total, size) => total + size, 0);

              return (
                <div key={rowIndex} className="flex min-h-0 flex-1 gap-0.5">
                  {photos.slice(start, start + columns).map((member) => (
                    <div key={member.id} className="min-w-0 flex-1 overflow-hidden">
                      <img
                        src={member.photoURL}
                        alt={member.name}
                        draggable={false}
                        loading="lazy"
                        className="
                          h-full w-full select-none object-cover
                          opacity-90 mix-blend-luminosity
                        "
                      />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* Scrim inferior: garante contraste do texto em qualquer tema */}
        <div
          className="
            pointer-events-none absolute inset-0 z-10
            bg-gradient-to-t from-black/65 via-black/15 to-transparent
          "
        />

        {/* Reflexo de luz que segue o cursor */}
        <div
          className="
            pointer-events-none absolute inset-0 z-20
            opacity-0 mix-blend-overlay
            transition-opacity duration-300
            group-hover:opacity-100
            motion-reduce:hidden
            [background:radial-gradient(420px_circle_at_var(--mx,50%)_var(--my,0%),rgba(255,255,255,0.35),transparent_60%)]
          "
        />

        {/* Conteúdo */}
        <div
          className="
            pointer-events-none absolute inset-x-0 bottom-0 z-30
            flex items-end justify-between gap-3
            p-5 text-white
          "
        >
          <div className="min-w-0">
            <h3 className="text-[34px] font-semibold leading-none tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
              PODS
            </h3>
            <p className="mt-1.5 truncate text-[13px] font-medium text-white/75">
              Espaço de trabalho do time
            </p>
          </div>

          <span
            className="
              shrink-0 rounded-full
              bg-white/15 px-3 py-1.5
              text-[12px] font-medium text-white
              backdrop-blur-xl backdrop-saturate-150
              shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]
            "
          >
            {memberCount} {memberCount === 1 ? "pessoa" : "pessoas"}
          </span>
        </div>

        {/* Borda de vidro: brilho interno sutil */}
        <div
          className="
            pointer-events-none absolute inset-0 z-40 rounded-[inherit]
            shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18),inset_0_1px_0_rgba(255,255,255,0.4)]
          "
        />
      </div>
    </div>
  );
}

export default PodsCard;