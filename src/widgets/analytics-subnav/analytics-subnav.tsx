import Link from "next/link";
import { cn } from "@/shared/lib/cn";

const ANALYTICS_LINKS = [
  { href: "/app/analytics", label: "Progresión e1RM" },
  { href: "/app/muscles", label: "Mapa muscular 2D" },
  { href: "/app/limitations", label: "Lesiones" },
  { href: "/app/nutrition", label: "Peso y Macros" },
  { href: "/app/coaching", label: "Coaching" },
] as const;

/**
 * Control segmentado horizontal entre vistas de analítica.
 * Sin prefetch para que las visitas offline nunca disparen peticiones RSC.
 */
export function AnalyticsSubnav({
  current,
}: {
  current: (typeof ANALYTICS_LINKS)[number]["href"];
}) {
  return (
    <nav
      aria-label="Secciones de analítica"
      className="flex gap-1 overflow-x-auto rounded-2xl bg-subtle p-1"
    >
      {ANALYTICS_LINKS.map((item) => {
        const active = item.href === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-3.5 text-xs whitespace-nowrap transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm",
              active
                ? "bg-surface font-semibold text-foreground"
                : "font-medium text-foreground-secondary hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
