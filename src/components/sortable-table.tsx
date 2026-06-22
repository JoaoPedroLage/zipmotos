import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SortDir = "asc" | "desc";
export type SortState<K extends string = string> = { key: K; dir: SortDir } | null;

/** Estado de ordenação reutilizável. Clicar alterna asc ↔ desc na mesma coluna. */
export function useSort<K extends string>(initial: SortState<K> = null) {
  const [sort, setSort] = useState<SortState<K>>(initial);
  function toggle(key: K) {
    setSort((s) =>
      s && s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" },
    );
  }
  return { sort, toggle, setSort };
}

type Comparable = string | number | null | undefined;

/**
 * Ordena uma cópia das linhas conforme o estado atual, usando o accessor da
 * coluna ativa. Números ordenam numericamente; texto/datas via localeCompare
 * pt-BR (ISO de data ordena cronologicamente). Nulos sempre por último.
 */
export function sortRows<T, K extends string>(
  rows: T[],
  sort: SortState<K>,
  accessors: Partial<Record<K, (row: T) => Comparable>>,
): T[] {
  if (!sort) return rows;
  const acc = accessors[sort.key];
  if (!acc) return rows;
  const dir = sort.dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = acc(a);
    const vb = acc(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
    return String(va).localeCompare(String(vb), "pt-BR", { numeric: true }) * dir;
  });
}

/** Cabeçalho <th> clicável com seta de ordenação (↑ asc, ↓ desc, ⇅ inativo). */
export function SortHeader<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
  className,
}: {
  label: string;
  sortKey: K;
  sort: SortState<K>;
  onSort: (key: K) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const active = sort?.key === sortKey;
  const Icon = active ? (sort!.dir === "asc" ? ArrowUp : ArrowDown) : ChevronsUpDown;
  return (
    <th
      className={cn(
        "px-4 py-3 font-medium",
        align === "right" ? "text-right" : "text-left",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          "inline-flex select-none items-center gap-1.5 transition-colors hover:text-foreground",
          align === "right" && "flex-row-reverse",
          active && "text-foreground",
        )}
        aria-label={`Ordenar por ${label}`}
      >
        <span>{label}</span>
        <Icon
          className={cn(
            "h-3.5 w-3.5 shrink-0",
            active ? "text-primary" : "text-muted-foreground/50",
          )}
        />
      </button>
    </th>
  );
}
