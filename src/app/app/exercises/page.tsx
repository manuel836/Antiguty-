"use client";

import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { getAnatomicalCoverage, type ExerciseCategory } from "@/entities/exercise";
import {
  createCustomExerciseOffline,
  ensureCatalogSeeded,
  searchExercisesOffline,
} from "@/entities/exercise/lib/catalog-seed";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import { localDb, type LocalExerciseRecord } from "@/shared/db/local-db";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

const CATEGORIES: Array<{ value: string; label: string }> = [
  { value: "all", label: "Todas" },
  { value: "strength", label: "Fuerza" },
  { value: "olympic", label: "Olímpicos" },
  { value: "plyometrics", label: "Pliometría" },
  { value: "cardio", label: "Cardio" },
  { value: "stretching", label: "Movilidad" },
  { value: "strongman", label: "Strongman" },
];

export default function ExercisesCatalogPage() {
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [items, setItems] = useState<LocalExerciseRecord[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [equipment, setEquipment] = useState("barbell");
  const [primaryMuscle, setPrimaryMuscle] = useState("quadriceps");
  const [joints, setJoints] = useState("");
  const [isUnilateral, setIsUnilateral] = useState(false);

  const [visibleLimit, setVisibleLimit] = useState(60);

  const refresh = async (q: string, cat: string) => {
    await ensureCatalogSeeded(localDb);
    const results = await searchExercisesOffline(localDb, {
      query: q,
      category: cat,
    });
    setItems(results);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    const delayMs = query.trim().length > 0 ? 150 : 0;
    const timerId = setTimeout(() => {
      const run = async () => {
        await ensureCatalogSeeded(localDb);
        const results = await searchExercisesOffline(localDb, {
          query,
          category,
        });
        if (active) {
          setItems(results);
          setVisibleLimit(60);
          setLoading(false);
        }
      };
      void run();
    }, delayMs);
    return () => {
      active = false;
      clearTimeout(timerId);
    };
  }, [query, category]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      return;
    }
    const parsedJoints = joints
      .split(",")
      .map((j) => j.trim().toLowerCase())
      .filter(Boolean);
    await createCustomExerciseOffline(localDb, {
      name,
      category: "strength" as ExerciseCategory,
      equipment,
      primaryMuscles: primaryMuscle ? [primaryMuscle] : [],
      jointsInvolved: parsedJoints,
      isUnilateral,
    });
    notifyOutboxChanged();
    setName("");
    setJoints("");
    setIsUnilateral(false);
    setShowCreate(false);
    await refresh(query, category);
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Catálogo de ejercicios
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-foreground-secondary">
            Base de dominio público disponible sin señal, con metadatos anatómicos para
            reemplazos seguros ante molestias.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setShowCreate((prev) => !prev)}
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Nuevo ejercicio
        </Button>
      </header>

      {showCreate ? (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="il-enter space-y-3 rounded-2xl border border-border bg-surface p-5"
        >
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Nombre del ejercicio
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Sentadilla frontal con pausa"
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 text-sm text-foreground"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-foreground-secondary">
                Equipo
              </span>
              <input
                type="text"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 text-sm text-foreground"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-foreground-secondary">
                Músculo primario
              </span>
              <input
                type="text"
                value={primaryMuscle}
                onChange={(e) => setPrimaryMuscle(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 text-sm text-foreground"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-foreground-secondary">
              Articulaciones (vacío marca Cobertura desconocida)
            </span>
            <input
              type="text"
              value={joints}
              onChange={(e) => setJoints(e.target.value)}
              placeholder="Ej. knee, hip"
              className="mt-1 min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle px-3 text-sm text-foreground"
            />
          </label>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={isUnilateral}
              onChange={(e) => setIsUnilateral(e.target.checked)}
              className="h-5 w-5 rounded border border-border-strong"
            />
            Ejercicio unilateral (L / R independiente)
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary">
              Guardar en catálogo local
            </Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-col gap-3">
        <label className="relative block">
          <span className="sr-only">Buscar en catálogo de ejercicios</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, músculo o equipo..."
            className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-surface pr-3 pl-9 text-sm text-foreground placeholder:text-muted"
          />
        </label>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
          {CATEGORIES.map((cat) => (
            <Button
              key={cat.value}
              variant={category === cat.value ? "primary" : "secondary"}
              aria-pressed={category === cat.value}
              onClick={() => setCategory(cat.value)}
              className="px-3 text-xs"
            >
              {cat.label}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-20 w-full rounded-2xl bg-subtle/60" />
          <div className="h-20 w-full rounded-2xl bg-subtle/60" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong/70 bg-surface p-8 text-center">
          <p className="font-display text-lg font-semibold text-foreground">
            Sin coincidencias locales
          </p>
          <p className="mt-1 text-sm text-foreground-secondary">
            Ajusta el filtro o crea un ejercicio personalizado arriba.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.slice(0, visibleLimit).map((ex) => {
              const coverage = getAnatomicalCoverage(ex);
              return (
                <li
                  key={ex.id}
                  className="flex flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-4"
                >
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">{ex.name}</h2>
                    <p className="mt-1 text-xs capitalize text-muted">
                      {ex.category} · {ex.equipment}
                    </p>
                    <p className="mt-1 text-xs text-foreground-secondary">
                      Primario: {ex.primaryMuscles.join(", ") || "no especificado"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ex.isUnilateral ? (
                      <StatusBadge tone="accent" label="Unilateral" />
                    ) : null}
                    {coverage === "coverage_unknown" ? (
                      <StatusBadge tone="neutral" label="Cobertura desconocida" />
                    ) : (
                      <StatusBadge tone="positive" label="Anatomía completa" />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {items.length > visibleLimit ? (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                onClick={() => setVisibleLimit((prev) => prev + 60)}
              >
                Mostrar más ({items.length - visibleLimit} restantes)
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
