import Link from "next/link";
import { Activity, LineChart, Scale, ShieldAlert, Users } from "lucide-react";
import { cn } from "@/shared/lib/cn";

const ANALYTICS_LINKS = [
  { href: "/app/analytics", label: "Progresión e1RM", icon: LineChart },
  { href: "/app/muscles", label: "Mapa muscular 2D", icon: Activity },
  { href: "/app/limitations", label: "Lesiones", icon: ShieldAlert },
  { href: "/app/nutrition", label: "Peso y Macros", icon: Scale },
  { href: "/app/coaching", label: "Coaching", icon: Users },
] as const;

/**
 * Control segmentado horizontal entre vistas de analítica y salud.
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
      className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-subtle/60 p-1"
    >
      {ANALYTICS_LINKS.map((item) => {
        const Icon = item.icon;
        const active = item.href === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs whitespace-nowrap transition-[background-color,color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm",
              active
                ? "border border-border bg-surface font-semibold text-foreground"
                : "border border-transparent font-medium text-foreground-secondary hover:bg-surface/60 hover:text-foreground",
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                active ? "text-accent" : "text-muted",
              )}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
