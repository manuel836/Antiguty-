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
    const run = async () => {
      await ensureCatalogSeeded(localDb);
      const results = await searchExercisesOffline(localDb, {
        query,
        category,
      });
      if (active) {
        setItems(results);
        setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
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
    setName("");
    setJoints("");
    setIsUnilateral(false);
    setShowCreate(false);
    await refresh(query, category);
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Catálogo offline
            </h1>
            <p className="mt-1 text-sm text-foreground-secondary">
              Semilla JSON de dominio público (sin imágenes externas) con metadatos
              anatómicos para <code className="font-mono text-xs">INV-06</code>.
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => setShowCreate((prev) => !prev)}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Nuevo ejercicio
          </Button>
        </div>

        {showCreate ? (
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="mt-4 space-y-3 rounded-xl border border-border-strong/60 bg-subtle p-4"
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
                className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground"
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
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground"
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
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground"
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
                className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground"
              />
            </label>
            <label className="inline-flex min-h-11 items-center gap-2 text-sm text-foreground">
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

        <div className="mt-4 flex flex-col gap-3">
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
              className="min-h-11 w-full rounded-xl border border-border-strong bg-subtle pr-3 pl-9 text-sm text-foreground placeholder:text-muted"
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
      </section>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-20 w-full rounded-2xl border border-border bg-surface" />
          <div className="h-20 w-full rounded-2xl border border-border bg-surface" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-8 text-center">
          <p className="text-base font-semibold text-foreground">
            Sin coincidencias locales
          </p>
          <p className="mt-1 text-sm text-foreground-secondary">
            Ajusta el filtro o crea un ejercicio personalizado arriba.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((ex) => {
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
      )}

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
