"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Dumbbell, Layers, Plus, RotateCcw, Search } from "lucide-react";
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
import { Card } from "@/shared/ui/card";
import { EmptyState } from "@/shared/ui/empty-state";
import { FieldLabel, Input, Select } from "@/shared/ui/form-controls";
import { PageHeader } from "@/shared/ui/page-header";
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

const EQUIPMENT_FILTERS: Array<{ value: string; label: string }> = [
  { value: "all", label: "Todo equipo" },
  { value: "barbell", label: "Barra" },
  { value: "dumbbell", label: "Mancuernas" },
  { value: "cable", label: "Polea" },
  { value: "machine", label: "Máquina" },
  { value: "body only", label: "Peso corporal" },
  { value: "e-z curl bar", label: "Barra Z" },
  { value: "kettlebell", label: "Pesa rusa" },
  { value: "bands", label: "Bandas" },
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
  const [equipmentFilter, setEquipmentFilter] = useState("all");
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

  const hasActiveFilters =
    query.trim().length > 0 ||
    category !== "all" ||
    muscle !== "all" ||
    equipmentFilter !== "all";

  const clearFilters = () => {
    setQuery("");
    setCategory("all");
    setMuscle("all");
    setEquipmentFilter("all");
  };

  const refresh = async (q: string, cat: string, mus: string, eq: string) => {
    await ensureCatalogSeeded(localDb);
    const results = await searchExercisesOffline(localDb, {
      query: q,
      category: cat,
      muscle: mus,
      equipment: eq,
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
          equipment: equipmentFilter,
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
  }, [query, category, muscle, equipmentFilter]);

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
    await refresh(query, category, muscle, equipmentFilter);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Catálogo de ejercicios"
        description="708 ejercicios con ilustraciones paso a paso, descripción técnica y modismos de gimnasio en México, listos sin señal."
        actions={
          <Button
            variant="primary"
            onClick={() => setShowCreate((prev) => !prev)}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Nuevo ejercicio
          </Button>
        }
      />

      {showCreate ? (
        <Card variant="elevated" padding="md" className="il-enter">
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
            <h2 className="font-display text-base font-semibold text-foreground">
              Agregar ejercicio personalizado
            </h2>
            <FieldLabel label="Nombre del ejercicio">
              <Input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Sentadilla frontal con pausa"
              />
            </FieldLabel>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldLabel label="Equipo">
                <Input
                  type="text"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                />
              </FieldLabel>
              <FieldLabel label="Músculo primario">
                <Input
                  type="text"
                  value={primaryMuscle}
                  onChange={(e) => setPrimaryMuscle(e.target.value)}
                />
              </FieldLabel>
            </div>
            <FieldLabel
              label="Articulaciones"
              hint="Vacío marca Cobertura desconocida"
            >
              <Input
                type="text"
                value={joints}
                onChange={(e) => setJoints(e.target.value)}
                placeholder="Ej. knee, hip"
              />
            </FieldLabel>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-foreground">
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
        </Card>
      ) : null}

      {/* Barra de búsqueda y filtros en una sola superficie */}
      <Card variant="default" padding="sm" className="space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_180px_180px]">
          <label className="relative block">
            <span className="sr-only">Buscar en catálogo de ejercicios</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-muted"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, modismo MX (cristos, serrucho, lagartijas)..."
              className="pl-10"
            />
          </label>

          <Select
            aria-label="Filtrar por grupo muscular"
            value={muscle}
            onChange={(e) => setMuscle(e.target.value)}
          >
            {MUSCLE_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filtrar por equipo"
            value={equipmentFilter}
            onChange={(e) => setEquipmentFilter(e.target.value)}
          >
            {EQUIPMENT_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filtrar por categoría"
          >
            {CATEGORIES.map((cat) => (
              <Button
                key={cat.value}
                variant={category === cat.value ? "primary" : "subtle"}
                aria-pressed={category === cat.value}
                onClick={() => setCategory(cat.value)}
                className="px-3 text-xs"
              >
                {cat.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters ? (
              <Button
                variant="ghost"
                onClick={clearFilters}
                className="px-2.5 text-xs text-muted hover:text-foreground"
              >
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                Limpiar
              </Button>
            ) : null}
            {!loading ? (
              <p className="font-mono text-xs tabular-nums text-muted">
                {items.length} {items.length === 1 ? "ejercicio" : "ejercicios"}
              </p>
            ) : null}
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy="true">
          <div className="h-28 w-full rounded-2xl bg-subtle/60" />
          <div className="h-28 w-full rounded-2xl bg-subtle/60" />
          <div className="h-28 w-full rounded-2xl bg-subtle/60" />
          <div className="h-28 w-full rounded-2xl bg-subtle/60" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-5 w-5" />}
          title="Sin coincidencias locales"
          description="Ningún ejercicio coincide con los filtros actuales. Limpia la búsqueda o crea uno personalizado para tu gimnasio."
          action={
            <>
              {hasActiveFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              ) : null}
              <Button variant="primary" onClick={() => setShowCreate(true)}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Nuevo ejercicio
              </Button>
            </>
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.slice(0, visibleLimit).map((ex) => {
              const coverage = getAnatomicalCoverage(ex);
              const hasTwoPhases = Boolean(ex.imageStart && ex.imagePeak);
              return (
                <li key={ex.id}>
                  <button
                    type="button"
                    data-testid={`catalog-item-${ex.slug}`}
                    onClick={() => setSelectedExercise(ex)}
                    className="group flex h-full w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-border bg-surface p-3.5 text-left transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-4"
                  >
                    <div className="relative shrink-0">
                      <ExerciseImage
                        src={ex.imageStart}
                        alt={`Ilustración de ${ex.name}`}
                        size="md"
                      />
                      {hasTwoPhases ? (
                        <span
                          aria-label="Incluye posición inicial y punto máximo"
                          className="absolute right-1 bottom-1 inline-flex items-center gap-0.5 rounded-md border border-border bg-surface/90 px-1 py-0.5 font-mono text-[10px] font-semibold text-foreground"
                        >
                          <Layers aria-hidden="true" className="h-2.5 w-2.5 text-accent" />
                          2
                        </span>
                      ) : null}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-sm font-semibold leading-snug text-foreground">
                          {ex.name}
                        </h2>
                        <ChevronRight
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                        />
                      </div>

                      <p className="truncate text-xs text-foreground-secondary">
                        {formatEquipmentEsMx(ex.equipment)} ·{" "}
                        {ex.primaryMuscles.length > 0
                          ? ex.primaryMuscles.map(formatMuscleEsMx).join(", ")
                          : formatCategoryEsMx(ex.category)}
                      </p>

                      {ex.aliases && ex.aliases.length > 0 ? (
                        <p className="truncate text-xs text-muted">
                          {ex.aliases.slice(0, 3).join(" · ")}
                        </p>
                      ) : null}

                      {ex.isUnilateral ||
                      ex.isBodyweight ||
                      coverage === "coverage_unknown" ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {ex.isUnilateral ? (
                            <StatusBadge tone="accent" label="Unilateral" />
                          ) : null}
                          {ex.isBodyweight ? (
                            <StatusBadge tone="neutral" label="Peso corporal" />
                          ) : null}
                          {coverage === "coverage_unknown" ? (
                            <StatusBadge
                              tone="warning"
                              label="Cobertura desconocida"
                            />
                          ) : null}
                        </div>
                      ) : null}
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
