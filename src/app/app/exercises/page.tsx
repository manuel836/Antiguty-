"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { getAnatomicalCoverage, type ExerciseCategory } from "@/entities/exercise";
import {
  createCustomExerciseOffline,
  ensureCatalogSeeded,
  formatCategoryEsMx,
  formatEquipmentEsMx,
  formatMuscleEsMx,
  searchExercisesOffline,
} from "@/entities/exercise/lib/catalog-seed";
import { ExerciseDetailDialog } from "@/features/exercise-catalog/exercise-detail-dialog";
import { ExerciseImage } from "@/features/exercise-catalog/exercise-image";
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
];

const MUSCLE_FILTERS: Array<{ value: string; label: string }> = [
  { value: "all", label: "Todos los músculos" },
  { value: "chest", label: "Pecho" },
  { value: "lats", label: "Espalda (dorsales)" },
  { value: "middle_back", label: "Espalda media" },
  { value: "shoulders", label: "Hombros" },
  { value: "biceps", label: "Bíceps" },
  { value: "triceps", label: "Tríceps" },
  { value: "forearms", label: "Antebrazos" },
  { value: "quadriceps", label: "Cuádriceps" },
  { value: "hamstrings", label: "Femoral" },
  { value: "glutes", label: "Glúteos" },
  { value: "calves", label: "Pantorrillas" },
  { value: "abdominals", label: "Abdomen / Core" },
  { value: "lower_back", label: "Lumbar" },
  { value: "traps", label: "Trapecio" },
  { value: "adductors", label: "Aductores" },
  { value: "abductors", label: "Abductores" },
];

export default function ExercisesCatalogPage() {
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [muscle, setMuscle] = useState("all");
  const [items, setItems] = useState<LocalExerciseRecord[]>([]);
  const [selectedExercise, setSelectedExercise] =
    useState<LocalExerciseRecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [equipment, setEquipment] = useState("barbell");
  const [primaryMuscle, setPrimaryMuscle] = useState("quadriceps");
  const [joints, setJoints] = useState("");
  const [isUnilateral, setIsUnilateral] = useState(false);

  const [visibleLimit, setVisibleLimit] = useState(48);

  const refresh = async (q: string, cat: string, mus: string) => {
    await ensureCatalogSeeded(localDb);
    const results = await searchExercisesOffline(localDb, {
      query: q,
      category: cat,
      muscle: mus,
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
          muscle,
        });
        if (active) {
          setItems(results);
          setVisibleLimit(48);
          setLoading(false);
        }
      };
      void run();
    }, delayMs);
    return () => {
      active = false;
      clearTimeout(timerId);
    };
  }, [query, category, muscle]);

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
    await refresh(query, category, muscle);
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Catálogo de ejercicios
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-foreground-secondary">
            708 ejercicios con ilustraciones paso a paso, descripción técnica y
            modismos de gimnasio en México, listos sin señal.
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_220px]">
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
              placeholder="Buscar por nombre, modismo MX (cristos, serrucho, lagartijas) o músculo..."
              className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-surface pr-3 pl-9 text-sm text-foreground placeholder:text-muted"
            />
          </label>

          <label className="block">
            <span className="sr-only">Filtrar por grupo muscular</span>
            <select
              aria-label="Filtrar por grupo muscular"
              value={muscle}
              onChange={(e) => setMuscle(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-surface px-3 text-sm text-foreground"
            >
              {MUSCLE_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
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
          {!loading ? (
            <p className="font-mono text-xs tabular-nums text-muted">
              {items.length} {items.length === 1 ? "ejercicio" : "ejercicios"}
            </p>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-24 w-full rounded-2xl bg-subtle/60" />
          <div className="h-24 w-full rounded-2xl bg-subtle/60" />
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
                <li key={ex.id}>
                  <button
                    type="button"
                    data-testid={`catalog-item-${ex.slug}`}
                    onClick={() => setSelectedExercise(ex)}
                    className="group flex h-full w-full cursor-pointer items-start gap-3.5 rounded-2xl border border-border bg-surface p-4 text-left transition-colors hover:border-border-strong hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <ExerciseImage
                      src={ex.imageStart}
                      alt={`Ilustración de ${ex.name}`}
                      size="md"
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-sm font-semibold leading-snug text-foreground">
                            {ex.name}
                          </h2>
                          <ChevronRight
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                          />
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatCategoryEsMx(ex.category)} ·{" "}
                          {formatEquipmentEsMx(ex.equipment)}
                        </p>
                        <p className="mt-1 truncate text-xs text-foreground-secondary">
                          {ex.primaryMuscles.length > 0
                            ? ex.primaryMuscles.map(formatMuscleEsMx).join(", ")
                            : "Músculo no especificado"}
                        </p>
                        {ex.aliases && ex.aliases.length > 0 ? (
                          <p className="mt-1 truncate text-xs text-muted">
                            Alias: {ex.aliases.slice(0, 3).join(" · ")}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {ex.isUnilateral ? (
                          <StatusBadge tone="accent" label="Unilateral" />
                        ) : null}
                        {coverage === "coverage_unknown" ? (
                          <StatusBadge tone="neutral" label="Cobertura desconocida" />
                        ) : (
                          <StatusBadge tone="positive" label="Anatomía completa" />
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          {items.length > visibleLimit ? (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                onClick={() => setVisibleLimit((prev) => prev + 48)}
              >
                Mostrar más ({items.length - visibleLimit} restantes)
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {selectedExercise ? (
        <ExerciseDetailDialog
          exercise={selectedExercise}
          onClose={() => setSelectedExercise(null)}
        />
      ) : null}

      <footer className="space-y-1.5 border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        <p>{HEALTH_DISCLAIMER}</p>
        <p className="text-muted">
          Exercise data by{" "}
          <a
            href="https://repdb.co"
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            RepDB (repdb.co)
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
