import Link from "next/link";

export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="2" />
      <path d="M1 11h20M11 1v20M11 11l10-6" stroke="currentColor" strokeWidth="2" />
      <rect x="12.5" y="12.5" width="7" height="7" rx="1.5" fill="var(--accent)" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} style={{ display: "inline-flex", alignItems: "center", gap: 10, font: "600 20px/1 var(--font-display)", letterSpacing: "-.03em" }}>
      <LogoMark /> maply
    </Link>
  );
}
