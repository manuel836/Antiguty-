import Link from "next/link";
import { buttonVariants } from "@/shared/ui/button";

const ANALYTICS_LINKS = [
  { href: "/app/analytics", label: "Progresión e1RM" },
  { href: "/app/muscles", label: "Mapa muscular 2D" },
  { href: "/app/limitations", label: "Lesiones" },
  { href: "/app/nutrition", label: "Peso y Macros" },
  { href: "/app/coaching", label: "Coaching" },
] as const;

/**
 * Sub-navegación entre pantallas de analítica. Sin prefetch para que las visitas
 * offline nunca disparen peticiones RSC.
 */
export function AnalyticsSubnav({ current }: { current: (typeof ANALYTICS_LINKS)[number]["href"] }) {
  return (
    <nav aria-label="Secciones de analítica" className="mb-4 flex flex-wrap gap-2">
      {ANALYTICS_LINKS.map((item) => {
        const active = item.href === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={buttonVariants({ variant: active ? "primary" : "secondary" })}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
