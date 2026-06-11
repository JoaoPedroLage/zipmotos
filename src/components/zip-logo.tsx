import { cn } from "@/lib/utils";

/**
 * Marca ZipMotos:
 * - Badge quadrado arredondado em primary com um raio (Z) cruzando uma roda.
 * - Wordmark "zipmotos" em semibold, com a sílaba "zip" em primary.
 *
 * Use `<ZipLogo />` para badge + wordmark, `<ZipLogo wordmark={false} />`
 * para só o badge (favicon-style).
 */
export function ZipLogo({
  className,
  size = 28,
  wordmark = true,
}: {
  className?: string;
  size?: number;
  wordmark?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <ZipMark size={size} />
      {wordmark ? (
        <span
          className="text-base font-semibold tracking-tight leading-none"
          style={{ fontSize: Math.round(size * 0.58) }}
        >
          <span className="text-primary">zip</span>
          <span>motos</span>
        </span>
      ) : null}
    </div>
  );
}

function ZipMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-label="ZipMotos"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Badge */}
      <rect x="0" y="0" width="32" height="32" rx="8" className="fill-primary" />
      {/* Roda (anel) */}
      <circle
        cx="16"
        cy="20"
        r="6.5"
        className="stroke-primary-foreground"
        strokeWidth="2"
        fill="none"
      />
      {/* Raio "Z" cruzando a roda — desenhado em cima */}
      <path
        d="M9 7 L22 7 L13 17 L22 17"
        className="stroke-primary-foreground"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
