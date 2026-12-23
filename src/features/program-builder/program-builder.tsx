"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  const [notice, setNotice] = useState<string | null>(null);
  const busyActionRef = useRef(false);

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
        const data = await listProgramsWithTemplatesOffline(localDb);
        if (!active) {
          return;
        }
        setPrograms(data.programs);
        setTemplates(data.templates);
        setStandaloneTemplates(data.standaloneTemplates);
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
      showNotice("Programa clonado con UUIDs independientes (INV-02).");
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
    showNotice("Plantilla actualizada sin afectar sesiones pasadas (INV-02).");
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
        className="rounded-xl border border-border bg-subtle p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`rename-input-${tpl.id}`}>
                  Nuevo nombre para {tpl.name}
                </label>
                <input
                  id={`rename-input-${tpl.id}`}
                  type="text"
                  data-testid={`rename-template-input-${tpl.id}`}
                  value={editingTemplateName}
                  onChange={(e) => setEditingTemplateName(e.target.value)}
                  className="min-h-11 flex-1 rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground"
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
                <h4 className="text-sm font-semibold text-foreground">{tpl.name}</h4>
                <p className="mt-0.5 text-xs text-muted">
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
          <ul className="mt-3 space-y-1.5">
            {tpl.exercises.map((ex) => (
              <li
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
              >
                <span className="font-medium text-foreground">
                  {ex.supersetGroup ? `[${ex.supersetGroup}] ` : ""}
                  {ex.exerciseName}
                </span>
                <span className="font-mono tabular-nums text-foreground-secondary">
                  {ex.targetSets}×{ex.repMin ?? "—"}–{ex.repMax ?? "—"}
                  {ex.targetRir !== null ? ` @ ${ex.targetRir} RIR` : ""}
                  {ex.restSeconds !== null ? ` · ${ex.restSeconds}s` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-3">
          <Button
            variant="subtle"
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
        <div className="h-36 w-full rounded-2xl border border-border bg-surface" />
        <div className="h-44 w-full rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Programas periodizados y plantillas
            </h1>
            <p className="mt-1 text-sm text-foreground-secondary">
              Organiza mesociclos, microciclos y días offline. Iniciar o editar una
              plantilla nunca altera sesiones pasadas (<strong>INV-02</strong>).
            </p>
          </div>
          {notice ? (
            <StatusBadge tone="positive" symbol="✓" label={notice} />
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="primary"
            data-testid="seed-starter-program-btn"
            onClick={() => void handleSeedStarter()}
          >
            <Sparkles aria-hidden="true" className="h-4 w-4" />
            Cargar programa base (4 semanas)
          </Button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <form
            onSubmit={(e) => void handleCreateProgram(e)}
            className="space-y-3 rounded-xl border border-border bg-subtle p-4"
          >
            <h2 className="text-sm font-semibold text-foreground">
              Nuevo programa periodizado
            </h2>
            <label className="block">
              <span className="text-xs font-medium text-foreground-secondary">
                Nombre del programa
              </span>
              <input
                type="text"
                required
                data-testid="program-name-input"
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                placeholder="Ej. Bloque Fuerza Otoño"
                className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-muted"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs font-medium text-foreground-secondary">
                  Enfoque
                </span>
                <select
                  value={programCategory}
                  onChange={(e) =>
                    setProgramCategory(e.target.value as ProgramCategory)
                  }
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground"
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-foreground-secondary">
                  Semanas
                </span>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={durationWeeks}
                  onChange={(e) => setDurationWeeks(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 font-mono text-sm tabular-nums text-foreground"
                />
              </label>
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

          <form
            onSubmit={(e) => void handleCreateStandaloneTemplate(e)}
            className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-subtle p-4"
          >
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">
                Nueva plantilla suelta
              </h2>
              <label className="block">
                <span className="text-xs font-medium text-foreground-secondary">
                  Nombre de la plantilla
                </span>
                <input
                  type="text"
                  required
                  data-testid="standalone-template-name-input"
                  value={standaloneName}
                  onChange={(e) => setStandaloneName(e.target.value)}
                  placeholder="Ej. Día brazos rápido"
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-muted"
                />
              </label>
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
        </div>
      </section>

      {programs.length === 0 && standaloneTemplates.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-center">
          <p className="text-base font-semibold text-foreground">
            Aún no tienes programas guardados
          </p>
          <p className="mt-1 text-sm text-foreground-secondary">
            Carga el programa base de 4 semanas o crea tu primer bloque arriba.
          </p>
        </section>
      ) : null}

      {programs.map((program) => {
        const grouped = groupProgramHierarchy(program, templates);
        return (
          <section
            key={program.id}
            data-testid={`program-card-${program.id}`}
            className="space-y-4 rounded-2xl border border-border bg-surface p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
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
                <h2 className="text-xl font-semibold text-foreground">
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

            {grouped.mesocycles.map((meso) => (
              <div key={meso.mesocycleIndex} className="space-y-3 border-t border-border pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Mesociclo {meso.mesocycleIndex}
                </h3>
                {meso.microcycles.map((micro) => (
                  <div key={micro.microcycleWeek} className="space-y-2">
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
          </section>
        );
      })}

      {standaloneTemplates.length > 0 ? (
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-foreground">
            Plantillas independientes ({standaloneTemplates.length})
          </h2>
          <div className="space-y-2.5">
            {standaloneTemplates.map((tpl) => renderTemplateCard(tpl))}
          </div>
        </section>
      ) : null}

      {pickerTemplate ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Añadir ejercicio a ${pickerTemplate.name}`}
          className="fixed inset-0 z-40 flex items-end justify-center bg-canvas/85 p-3 sm:items-center"
        >
          <div className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-2xl border border-border-strong bg-surface p-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 pb-3">
              <h2 className="truncate text-base font-semibold text-foreground">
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
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">Rep mín</span>
                <input
                  type="number"
                  min={1}
                  value={repMin}
                  onChange={(e) => setRepMin(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-foreground-secondary">Rep máx</span>
                <input
                  type="number"
                  min={1}
                  value={repMax}
                  onChange={(e) => setRepMax(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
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
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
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
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-subtle px-2 font-mono text-xs tabular-nums text-foreground"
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
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-subtle px-2 font-mono text-xs text-foreground placeholder:text-muted"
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
                className="min-h-11 w-full rounded-xl border border-border-strong bg-subtle pr-3 pl-9 text-sm text-foreground placeholder:text-muted"
              />
            </label>

            <ul className="flex-1 space-y-2 overflow-y-auto pr-1">
              {catalogResults.map((ex) => (
                <li key={ex.id}>
                  <button
                    type="button"
                    onClick={() => void handleAddExerciseToTemplate(ex)}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-subtle px-3 py-2 text-left hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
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

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
