"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Dumbbell,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  ensureCatalogSeeded,
  searchExercisesOffline,
} from "@/entities/exercise/lib/catalog-seed";
import type { ProgressionMode } from "@/entities/program";
import {
  groupProgramHierarchy,
  type LocalProgramRecord,
  type LocalTemplateExerciseItem,
  type LocalWorkoutTemplateRecord,
  type ProgramCategory,
} from "@/entities/program/lib/program-hierarchy";
import { ExerciseImage } from "@/features/exercise-catalog/exercise-image";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  cloneProgramOffline,
  cloneWorkoutTemplateOffline,
  deleteProgramOffline,
  deleteWorkoutTemplateOffline,
  listProgramsWithTemplatesOffline,
  localDb,
  seedStarterPeriodizedProgramOffline,
  startSessionFromTemplateOffline,
  upsertProgramOffline,
  upsertWorkoutTemplateOffline,
  type LocalExerciseRecord,
} from "@/shared/db/local-db";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { EmptyState } from "@/shared/ui/empty-state";
import { FieldLabel, Input, Select } from "@/shared/ui/form-controls";
import { PageHeader } from "@/shared/ui/page-header";
import { StatusBadge } from "@/shared/ui/status-badge";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

const CATEGORY_LABELS: Record<ProgramCategory, string> = {
  hypertrophy: "Hipertrofia",
  strength: "Fuerza",
  powerbuilding: "Powerbuilding",
  general: "General",
};

export function ProgramBuilder() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [programs, setPrograms] = useState<LocalProgramRecord[]>([]);
  const [templates, setTemplates] = useState<LocalWorkoutTemplateRecord[]>([]);
  const [standaloneTemplates, setStandaloneTemplates] = useState<
    LocalWorkoutTemplateRecord[]
  >([]);
  const [fullCatalog, setFullCatalog] = useState<LocalExerciseRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const busyActionRef = useRef(false);

  const catalogById = useMemo(
    () => new Map(fullCatalog.map((ex) => [ex.id, ex])),
    [fullCatalog],
  );
  const catalogBySlug = useMemo(
    () => new Map(fullCatalog.map((ex) => [ex.slug, ex])),
    [fullCatalog],
  );

  // Create program form
  const [programName, setProgramName] = useState("");
  const [programCategory, setProgramCategory] =
    useState<ProgramCategory>("hypertrophy");
  const [durationWeeks, setDurationWeeks] = useState("4");

  // Create standalone template form
  const [standaloneName, setStandaloneName] = useState("");

  // Inline template editing state
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editingTemplateName, setEditingTemplateName] = useState("");

  // Exercise picker for a template
  const [pickerTemplate, setPickerTemplate] =
    useState<LocalWorkoutTemplateRecord | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<LocalExerciseRecord[]>([]);
  const [targetSets, setTargetSets] = useState("3");
  const [repMin, setRepMin] = useState("8");
  const [repMax, setRepMax] = useState("12");
  const [targetRir, setTargetRir] = useState("2");
  const [restSeconds, setRestSeconds] = useState("120");
  const [supersetGroup, setSupersetGroup] = useState("");
  const [progressionMode, setProgressionMode] =
    useState<ProgressionMode>("double");

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const reloadAll = async () => {
    const data = await listProgramsWithTemplatesOffline(localDb);
    setPrograms(data.programs);
    setTemplates(data.templates);
    setStandaloneTemplates(data.standaloneTemplates);
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        await ensureCatalogSeeded(localDb);
        const [data, exercises] = await Promise.all([
          listProgramsWithTemplatesOffline(localDb),
          localDb.exercises.toArray(),
        ]);
        if (!active) {
          return;
        }
        setPrograms(data.programs);
        setTemplates(data.templates);
        setStandaloneTemplates(data.standaloneTemplates);
        setFullCatalog(exercises);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!pickerTemplate) {
      return;
    }
    let active = true;
    const runSearch = async () => {
      const results = await searchExercisesOffline(localDb, { query: pickerQuery });
      if (active) {
        setCatalogResults(results.slice(0, 30));
      }
    };
    void runSearch();
    return () => {
      active = false;
    };
  }, [pickerTemplate, pickerQuery]);

  const handleSeedStarter = async () => {
    if (busyActionRef.current) {
      return;
    }
    busyActionRef.current = true;
    try {
      await ensureCatalogSeeded(localDb);
      await seedStarterPeriodizedProgramOffline(localDb);
      await reloadAll();
      notifyOutboxChanged();
      showNotice("Programa base de 4 semanas creado offline.");
    } finally {
      busyActionRef.current = false;
    }
  };

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyActionRef.current || !programName.trim()) {
      return;
    }
    busyActionRef.current = true;
    try {
      const { program } = await upsertProgramOffline(localDb, {
        name: programName,
        category: programCategory,
        durationWeeks: Number(durationWeeks) || 4,
        mesocycleCount: 1,
      });
      await upsertWorkoutTemplateOffline(localDb, {
        programId: program.id,
        mesocycleIndex: 1,
        microcycleWeek: 1,
        dayIndex: 1,
        name: `${program.name} · Día 1`,
        exercises: [],
      });
      setProgramName("");
      await reloadAll();
      notifyOutboxChanged();
      showNotice("Programa creado con Día 1 listo para editar.");
    } finally {
      busyActionRef.current = false;
    }
  };

  const handleCreateStandaloneTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyActionRef.current || !standaloneName.trim()) {
      return;
    }
    busyActionRef.current = true;
    try {
      await upsertWorkoutTemplateOffline(localDb, {
        programId: null,
        name: standaloneName,
        exercises: [],
      });
      setStandaloneName("");
      await reloadAll();
      notifyOutboxChanged();
      showNotice("Plantilla independiente creada.");
    } finally {
      busyActionRef.current = false;
    }
  };

  const handleCloneProgram = async (programId: string) => {
    if (busyActionRef.current) {
      return;
    }
    busyActionRef.current = true;
    try {
      await cloneProgramOffline(localDb, programId);
      await reloadAll();
      notifyOutboxChanged();
      showNotice("Programa clonado con identificadores independientes.");
    } finally {
      busyActionRef.current = false;
    }
  };

  const handleDeleteProgram = async (programId: string) => {
    await deleteProgramOffline(localDb, programId);
    await reloadAll();
    notifyOutboxChanged();
    showNotice("Programa eliminado (el historial pasado permanece intacto).");
  };

  const handleAddDayToProgram = async (program: LocalProgramRecord) => {
    const owned = templates.filter((t) => t.programId === program.id);
    const nextDay = owned.length + 1;
    await upsertWorkoutTemplateOffline(localDb, {
      programId: program.id,
      mesocycleIndex: 1,
      microcycleWeek: 1,
      dayIndex: nextDay,
      name: `Semana 1 · Día ${nextDay}`,
      exercises: [],
    });
    await reloadAll();
    notifyOutboxChanged();
  };

  const handleCloneTemplate = async (tpl: LocalWorkoutTemplateRecord) => {
    await cloneWorkoutTemplateOffline(localDb, tpl.id, {
      dayIndex: tpl.dayIndex + 1,
    });
    await reloadAll();
    notifyOutboxChanged();
    showNotice("Día duplicado de forma independiente.");
  };

  const handleDeleteTemplate = async (templateId: string) => {
    await deleteWorkoutTemplateOffline(localDb, templateId);
    await reloadAll();
    notifyOutboxChanged();
  };

  const handleSaveRename = async (tpl: LocalWorkoutTemplateRecord) => {
    if (!editingTemplateName.trim()) {
      return;
    }
    await upsertWorkoutTemplateOffline(localDb, {
      id: tpl.id,
      name: editingTemplateName,
    });
    setEditingTemplateId(null);
    setEditingTemplateName("");
    await reloadAll();
    notifyOutboxChanged();
    showNotice("Plantilla actualizada sin afectar sesiones pasadas.");
  };

  const handleAddExerciseToTemplate = async (exercise: LocalExerciseRecord) => {
    if (!pickerTemplate) {
      return;
    }
    const newItem: LocalTemplateExerciseItem = {
      id: crypto.randomUUID(),
      exerciseId: exercise.id,
      slug: exercise.slug,
      exerciseName: exercise.name,
      equipment: exercise.equipment,
      isUnilateral: Boolean(exercise.isUnilateral),
      isBodyweight: Boolean(exercise.isBodyweight),
      weightIncrementKg: exercise.weightIncrementKg ?? 2.5,
      primaryMuscles: [...exercise.primaryMuscles],
      orderIndex: pickerTemplate.exercises.length + 1,
      supersetGroup: supersetGroup.trim() ? supersetGroup.trim().toUpperCase() : null,
      targetSets: Math.min(30, Math.max(1, Number(targetSets) || 3)),
      repMin: Number(repMin) || null,
      repMax: Number(repMax) || null,
      targetRir: targetRir.trim() === "" ? null : Number(targetRir),
      restSeconds: Number(restSeconds) || 120,
      firstLimbRestSeconds: exercise.isUnilateral ? 90 : null,
      tempo: null,
      progressionMode,
      notes: null,
    };

    await upsertWorkoutTemplateOffline(localDb, {
      id: pickerTemplate.id,
      name: pickerTemplate.name,
      exercises: [...pickerTemplate.exercises, newItem],
    });
    setPickerTemplate(null);
    setPickerQuery("");
    setSupersetGroup("");
    await reloadAll();
    notifyOutboxChanged();
  };

  const handleStartDay = async (templateId: string) => {
    if (busyActionRef.current) {
      return;
    }
    busyActionRef.current = true;
    try {
      const started = await startSessionFromTemplateOffline(localDb, templateId);
      if (!started) {
        return;
      }
      notifyOutboxChanged();
      router.push("/app/workout");
    } finally {
      busyActionRef.current = false;
    }
  };

  const renderTemplateCard = (tpl: LocalWorkoutTemplateRecord) => {
    const isEditing = editingTemplateId === tpl.id;
    return (
      <article
        key={tpl.id}
        data-testid={`template-card-${tpl.id}`}
        className="overflow-hidden rounded-xl border border-border/85 bg-surface"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 px-4 py-3">
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`rename-input-${tpl.id}`}>
                  Nuevo nombre para {tpl.name}
                </label>
                <Input
                  id={`rename-input-${tpl.id}`}
                  type="text"
                  data-testid={`rename-template-input-${tpl.id}`}
                  value={editingTemplateName}
                  onChange={(e) => setEditingTemplateName(e.target.value)}
                  className="flex-1"
                />
                <Button
                  variant="primary"
                  data-testid={`save-template-name-btn-${tpl.id}`}
                  onClick={() => void handleSaveRename(tpl)}
                >
                  Guardar nombre
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditingTemplateId(null);
                    setEditingTemplateName("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            ) : (
              <>
                <h4 className="font-display text-sm font-semibold text-foreground">
                  {tpl.name}
                </h4>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-muted">
                  Día {tpl.dayIndex} · {tpl.exercises.length} ejercicio
                  {tpl.exercises.length === 1 ? "" : "s"}
                </p>
              </>
            )}
            {tpl.notes ? (
              <p className="mt-1 text-xs text-foreground-secondary">{tpl.notes}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="primary"
              data-testid={`start-program-day-btn-${tpl.id}`}
              onClick={() => void handleStartDay(tpl.id)}
              className="px-3 text-xs"
            >
              <Dumbbell aria-hidden="true" className="h-3.5 w-3.5" />
              Entrenar este día
            </Button>
            <Button
              variant="secondary"
              size="icon"
              data-testid={`edit-template-btn-${tpl.id}`}
              aria-label={`Renombrar plantilla ${tpl.name}`}
              onClick={() => {
                setEditingTemplateId(tpl.id);
                setEditingTemplateName(tpl.name);
              }}
            >
              <Pencil aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              data-testid={`clone-template-btn-${tpl.id}`}
              aria-label={`Duplicar plantilla ${tpl.name}`}
              onClick={() => void handleCloneTemplate(tpl)}
            >
              <Copy aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Eliminar plantilla ${tpl.name}`}
              onClick={() => void handleDeleteTemplate(tpl.id)}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4 text-danger" />
            </Button>
          </div>
        </div>

        {tpl.exercises.length > 0 ? (
          <ul className="divide-y divide-border/65 px-4">
            {tpl.exercises.map((ex) => {
              const cat =
                catalogById.get(ex.exerciseId) ?? catalogBySlug.get(ex.slug);
              return (
                <li
                  key={ex.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {cat?.imageStart ? (
                      <ExerciseImage
                        src={cat.imageStart}
                        alt={cat.name}
                        size="sm"
                        className="h-8 w-8 rounded-lg"
                      />
                    ) : null}
                    <span className="truncate font-medium text-foreground">
                      {ex.supersetGroup ? `[${ex.supersetGroup}] ` : ""}
                      {cat?.name ?? ex.exerciseName}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-foreground-secondary">
                    {ex.targetSets}×{ex.repMin ?? "—"}–{ex.repMax ?? "—"}
                    {ex.targetRir !== null ? ` @ ${ex.targetRir} RIR` : ""}
                    {ex.restSeconds !== null ? ` · ${ex.restSeconds}s` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : null}

        <div className="border-t border-border/70 bg-subtle/25 px-3 py-2">
          <Button
            variant="ghost"
            onClick={() => setPickerTemplate(tpl)}
            className="text-xs"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            Añadir ejercicio al día
          </Button>
        </div>
      </article>
    );
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando programas">
        <div className="h-36 w-full rounded-2xl bg-subtle/60" />
        <div className="h-44 w-full rounded-2xl bg-subtle/60" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Programas y plantillas"
        description="Organiza mesociclos, semanas y días. Editar o renombrar una plantilla jamás altera tus sesiones pasadas."
        actions={
          <>
            {notice ? (
              <StatusBadge tone="positive" symbol="✓" label={notice} />
            ) : null}
            <Button
              variant="primary"
              data-testid="seed-starter-program-btn"
              onClick={() => void handleSeedStarter()}
            >
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              Cargar programa base (4 semanas)
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card variant="default" padding="md">
          <form onSubmit={(e) => void handleCreateProgram(e)} className="space-y-3.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              Nuevo programa periodizado
            </h2>
            <FieldLabel label="Nombre del programa">
              <Input
                type="text"
                required
                data-testid="program-name-input"
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                placeholder="Ej. Bloque Fuerza Otoño"
              />
            </FieldLabel>
            <div className="grid grid-cols-2 gap-2.5">
              <FieldLabel label="Enfoque">
                <Select
                  value={programCategory}
                  onChange={(e) =>
                    setProgramCategory(e.target.value as ProgramCategory)
                  }
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FieldLabel>
              <FieldLabel label="Semanas">
                <Input
                  type="number"
                  min={1}
                  max={52}
                  value={durationWeeks}
                  onChange={(e) => setDurationWeeks(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </FieldLabel>
            </div>
            <Button
              type="submit"
              variant="secondary"
              data-testid="create-program-btn"
              className="w-full"
            >
              <Layers aria-hidden="true" className="h-4 w-4" />
              Crear programa
            </Button>
          </form>
        </Card>

        <Card variant="default" padding="md" className="flex flex-col">
          <form
            onSubmit={(e) => void handleCreateStandaloneTemplate(e)}
            className="flex flex-1 flex-col justify-between gap-3.5"
          >
            <div className="space-y-3.5">
              <h2 className="font-display text-base font-semibold text-foreground">
                Nueva plantilla suelta
              </h2>
              <FieldLabel label="Nombre de la plantilla">
                <Input
                  type="text"
                  required
                  data-testid="standalone-template-name-input"
                  value={standaloneName}
                  onChange={(e) => setStandaloneName(e.target.value)}
                  placeholder="Ej. Día brazos rápido"
                />
              </FieldLabel>
            </div>
            <Button
              type="submit"
              variant="secondary"
              data-testid="create-standalone-template-btn"
              className="w-full"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Crear plantilla suelta
            </Button>
          </form>
        </Card>
      </div>

      {programs.length === 0 && standaloneTemplates.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="Aún no tienes programas guardados"
          description="Carga el programa base de 4 semanas para empezar con una estructura lista o crea tu primer bloque arriba."
          action={
            <Button variant="primary" onClick={() => void handleSeedStarter()}>
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              Cargar programa base (4 semanas)
            </Button>
          }
        />
      ) : null}

      {programs.map((program) => {
        const grouped = groupProgramHierarchy(program, templates);
        return (
          <Card
            key={program.id}
            variant="default"
            padding="none"
            data-testid={`program-card-${program.id}`}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
              <div className="min-w-0">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <StatusBadge
                    tone="accent"
                    label={CATEGORY_LABELS[program.category]}
                  />
                  <StatusBadge
                    tone="neutral"
                    symbol={`${program.durationWeeks}s`}
                    label="Duración"
                  />
                </div>
                <h2 className="font-display text-xl font-semibold text-foreground">
                  {program.name}
                </h2>
                {program.description ? (
                  <p className="mt-1 text-sm text-foreground-secondary">
                    {program.description}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  data-testid={`clone-program-btn-${program.id}`}
                  onClick={() => void handleCloneProgram(program.id)}
                >
                  <Copy aria-hidden="true" className="h-4 w-4" />
                  Clonar programa
                </Button>
                <Button
                  variant="subtle"
                  onClick={() => void handleAddDayToProgram(program)}
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Añadir día
                </Button>
                <Button
                  variant="danger"
                  size="icon"
                  aria-label={`Eliminar programa ${program.name}`}
                  onClick={() => void handleDeleteProgram(program.id)}
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="divide-y divide-border/80 bg-subtle/20">
              {grouped.mesocycles.map((meso) => (
                <div key={meso.mesocycleIndex} className="space-y-3 p-5">
                  <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Mesociclo {meso.mesocycleIndex}
                  </h3>
                  {meso.microcycles.map((micro) => (
                    <div key={micro.microcycleWeek} className="space-y-2.5">
                      <p className="text-xs font-medium text-foreground-secondary">
                        Microciclo · Semana {micro.microcycleWeek}
                      </p>
                      <div className="space-y-2.5">
                        {micro.days.map((day) => renderTemplateCard(day))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
        );
      })}

      {standaloneTemplates.length > 0 ? (
        <Card variant="default" padding="none" className="overflow-hidden">
          <div className="border-b border-border/80 px-5 py-4">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Plantillas independientes ({standaloneTemplates.length})
            </h2>
          </div>
          <div className="space-y-2.5 bg-subtle/20 p-5">
            {standaloneTemplates.map((tpl) => renderTemplateCard(tpl))}
          </div>
        </Card>
      ) : null}

      {pickerTemplate ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Añadir ejercicio a ${pickerTemplate.name}`}
          className="fixed inset-0 z-40 flex items-end justify-center bg-canvas/80 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="il-enter flex max-h-[85dvh] w-full max-w-lg flex-col rounded-2xl border border-border-strong/70 bg-surface p-4 shadow-xl sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3">
              <h2 className="truncate font-display text-lg font-semibold text-foreground">
                Añadir a: {pickerTemplate.name}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Cerrar selector"
                onClick={() => setPickerTemplate(null)}
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </Button>
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">Series</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={targetSets}
                  onChange={(e) => setTargetSets(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong/75 bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">Rep mín</span>
                <input
                  type="number"
                  min={1}
                  value={repMin}
                  onChange={(e) => setRepMin(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong/75 bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">Rep máx</span>
                <input
                  type="number"
                  min={1}
                  value={repMax}
                  onChange={(e) => setRepMax(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong/75 bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">RIR</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={targetRir}
                  onChange={(e) => setTargetRir(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong/75 bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">Desc (s)</span>
                <input
                  type="number"
                  min={15}
                  max={900}
                  value={restSeconds}
                  onChange={(e) => setRestSeconds(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong/75 bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">Superserie</span>
                <input
                  type="text"
                  maxLength={2}
                  placeholder="A"
                  value={supersetGroup}
                  onChange={(e) => setSupersetGroup(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong/75 bg-subtle px-2 font-mono text-xs text-foreground placeholder:text-muted"
                />
              </label>
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-foreground-secondary">Progresión:</span>
              {(["double", "linear", "manual"] as ProgressionMode[]).map((mode) => (
                <Button
                  key={mode}
                  variant={progressionMode === mode ? "primary" : "secondary"}
                  onClick={() => setProgressionMode(mode)}
                  className="px-3 text-xs"
                >
                  {mode === "double" ? "Doble" : mode === "linear" ? "Lineal" : "Manual"}
                </Button>
              ))}
            </div>

            <label className="relative mb-3 block">
              <span className="sr-only">Buscar ejercicio</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-muted"
              />
              <input
                type="search"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Buscar por nombre, músculo o equipo..."
                className="min-h-11 w-full rounded-xl border border-border-strong/75 bg-subtle pr-3 pl-9 text-sm text-foreground placeholder:text-muted"
              />
            </label>

            <ul className="flex-1 divide-y divide-border/70 overflow-y-auto rounded-xl bg-subtle/40 pr-1">
              {catalogResults.map((ex) => (
                <li key={ex.id}>
                  <button
                    type="button"
                    onClick={() => void handleAddExerciseToTemplate(ex)}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {ex.name}
                      </p>
                      <p className="truncate text-xs capitalize text-muted">
                        {ex.equipment} · {ex.primaryMuscles.join(", ") || "sin músculo"}
                      </p>
                    </div>
                    <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <footer className="border-t border-border/80 pt-5 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
