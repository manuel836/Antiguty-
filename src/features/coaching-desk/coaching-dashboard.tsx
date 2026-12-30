"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ClipboardCheck, Trash2, Users } from "lucide-react";
import { normalizeBodyweightInput } from "@/entities/analytics/lib/body-metrics";
import { ensureCatalogSeeded } from "@/entities/exercise/lib/catalog-seed";
import {
  evaluateSessionReadiness,
  READINESS_STATUS_LABELS,
  REFLECTION_NOTES_MAX_LENGTH,
  summarizeAthleteCheckIns,
  type ReadinessStatus,
} from "@/entities/program/lib/coaching-local";
import type { LocalProgramRecord } from "@/entities/program/lib/program-hierarchy";
import { HEALTH_DISCLAIMER } from "@/shared/config/brand";
import {
  addCoachCheckInOffline,
  addCoachFeedbackNoteOffline,
  assignProgramToCoachClientOffline,
  deleteCoachClientOffline,
  listCoachClientsOffline,
  listProgramsWithTemplatesOffline,
  localDb,
  seedStarterPeriodizedProgramOffline,
  upsertCoachClientOffline,
  type LocalCoachClientRecord,
} from "@/shared/db/local-db";
import { useLocalPreferences } from "@/shared/lib/preferences";
import { formatWeightDisplay } from "@/shared/lib/units";
import { Button, buttonVariants } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { AnalyticsSubnav } from "@/widgets/analytics-subnav/analytics-subnav";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

const INPUT_CLASS =
  "mt-1 min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-muted";
const LABEL_CLASS = "text-xs font-medium text-foreground-secondary";

function readinessTone(
  status: ReadinessStatus,
): "positive" | "warning" | "danger" | "neutral" {
  if (status === "optimal") {
    return "positive";
  }
  if (status === "moderate") {
    return "warning";
  }
  if (status === "high_fatigue") {
    return "danger";
  }
  return "neutral";
}

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : Number.NaN;
}

function parseOptionalDecimal(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : Number.NaN;
}

export function CoachingDashboard() {
  const prefs = useLocalPreferences();
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<LocalCoachClientRecord[]>([]);
  const [programs, setPrograms] = useState<LocalProgramRecord[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string>("");

  // Athlete form
  const [athleteName, setAthleteName] = useState("");
  const [athleteGoal, setAthleteGoal] = useState("");
  const [athleteNotes, setAthleteNotes] = useState("");
  const [athleteError, setAthleteError] = useState<string | null>(null);
  const [athleteStatus, setAthleteStatus] = useState<string | null>(null);
  const athleteLockRef = useRef(false);

  // Program assign
  const [assignStatus, setAssignStatus] = useState<string | null>(null);
  const seedLockRef = useRef(false);
  const assignLockRef = useRef(false);

  // Check-in form
  const [ciSleep, setCiSleep] = useState("");
  const [ciEnergy, setCiEnergy] = useState("");
  const [ciSoreness, setCiSoreness] = useState("");
  const [ciAdherence, setCiAdherence] = useState("");
  const [ciWeight, setCiWeight] = useState("");
  const [ciNote, setCiNote] = useState("");
  const [ciError, setCiError] = useState<string | null>(null);
  const [ciStatus, setCiStatus] = useState<string | null>(null);
  const checkInLockRef = useRef(false);

  // Coach feedback
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);
  const feedbackLockRef = useRef(false);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const [clientList, programData] = await Promise.all([
        listCoachClientsOffline(localDb),
        listProgramsWithTemplatesOffline(localDb),
      ]);
      if (active) {
        setClients(clientList);
        setPrograms(programData.programs);
        setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const reload = async () => {
    const [clientList, programData] = await Promise.all([
      listCoachClientsOffline(localDb),
      listProgramsWithTemplatesOffline(localDb),
    ]);
    setClients(clientList);
    setPrograms(programData.programs);
  };

  const selectedClient =
    clients.find((client) => client.id === selectedClientId) ?? clients[0] ?? null;
  const effectiveProgramId =
    programs.some((program) => program.id === selectedProgramId)
      ? selectedProgramId
      : (programs[0]?.id ?? "");

  const handleCreateAthlete = async (event: React.FormEvent) => {
    event.preventDefault();
    if (athleteLockRef.current) {
      return;
    }
    athleteLockRef.current = true;
    setAthleteError(null);
    setAthleteStatus(null);
    try {
      const created = await upsertCoachClientOffline(localDb, {
        name: athleteName,
        goal: athleteGoal.trim() === "" ? null : athleteGoal,
        notes: athleteNotes.trim() === "" ? null : athleteNotes,
      });
      setSelectedClientId(created.id);
      setAthleteName("");
      setAthleteGoal("");
      setAthleteNotes("");
      setAthleteStatus(`Atleta ${created.name} registrado.`);
      await reload();
    } catch (error) {
      setAthleteError(
        error instanceof RangeError ? error.message : "No se pudo crear el atleta.",
      );
    } finally {
      athleteLockRef.current = false;
    }
  };

  const handleDeleteAthlete = async (clientId: string) => {
    await deleteCoachClientOffline(localDb, clientId);
    if (selectedClientId === clientId) {
      setSelectedClientId(null);
    }
    await reload();
  };

  const handleSeedProgram = async () => {
    if (seedLockRef.current) {
      return;
    }
    seedLockRef.current = true;
    setAssignStatus(null);
    try {
      await ensureCatalogSeeded(localDb);
      const seeded = await seedStarterPeriodizedProgramOffline(localDb);
      setSelectedProgramId(seeded.program.id);
      notifyOutboxChanged();
      setAssignStatus("Programa base creado y listo para asignar.");
      await reload();
    } finally {
      seedLockRef.current = false;
    }
  };

  const handleAssignProgram = async () => {
    if (assignLockRef.current || !selectedClient || !effectiveProgramId) {
      return;
    }
    assignLockRef.current = true;
    setAssignStatus(null);
    try {
      const result = await assignProgramToCoachClientOffline(
        localDb,
        selectedClient.id,
        effectiveProgramId,
      );
      if (result) {
        notifyOutboxChanged();
        setAssignStatus(
          `Copia independiente creada: ${result.program.name} (INV-02).`,
        );
        await reload();
      }
    } finally {
      assignLockRef.current = false;
    }
  };

  const handleSaveCheckIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (checkInLockRef.current || !selectedClient) {
      return;
    }
    checkInLockRef.current = true;
    setCiError(null);
    setCiStatus(null);
    try {
      const adherencePct = parseOptionalDecimal(ciAdherence);
      if (adherencePct !== null && Number.isNaN(adherencePct)) {
        throw new RangeError("La adherencia debe ser un número entre 0 y 100.");
      }
      const rawWeight = parseOptionalDecimal(ciWeight);
      const bodyweightKg = normalizeBodyweightInput(rawWeight, prefs.weightUnit);
      const updated = await addCoachCheckInOffline(localDb, selectedClient.id, {
        sleep: parseOptionalInt(ciSleep),
        energy: parseOptionalInt(ciEnergy),
        soreness: parseOptionalInt(ciSoreness),
        adherencePct,
        bodyweightKg,
        note: ciNote.trim() === "" ? null : ciNote,
      });
      if (updated) {
        setCiSleep("");
        setCiEnergy("");
        setCiSoreness("");
        setCiAdherence("");
        setCiWeight("");
        setCiNote("");
        setCiStatus("Check-in guardado en este dispositivo.");
        await reload();
      }
    } catch (error) {
      setCiError(
        error instanceof RangeError ? error.message : "No se pudo guardar el check-in.",
      );
    } finally {
      checkInLockRef.current = false;
    }
  };

  const handleSaveFeedback = async (event: React.FormEvent) => {
    event.preventDefault();
    if (feedbackLockRef.current || !selectedClient) {
      return;
    }
    feedbackLockRef.current = true;
    setFeedbackError(null);
    setFeedbackStatus(null);
    try {
      const updated = await addCoachFeedbackNoteOffline(
        localDb,
        selectedClient.id,
        feedbackText,
      );
      if (updated) {
        setFeedbackText("");
        setFeedbackStatus("Nota de feedback guardada.");
        await reload();
      }
    } catch (error) {
      setFeedbackError(
        error instanceof RangeError ? error.message : "No se pudo guardar la nota.",
      );
    } finally {
      feedbackLockRef.current = false;
    }
  };

  const checkInSummary = selectedClient
    ? summarizeAthleteCheckIns(selectedClient.checkIns)
    : null;

  return (
    <div className="flex flex-col gap-5">
      <AnalyticsSubnav current="/app/coaching" />

      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-start gap-3">
          <Users aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Escritorio de coaching local
            </h1>
            <p className="mt-1 text-sm text-foreground-secondary">
              Gestiona atletas, check-ins y feedback 100 % offline en IndexedDB. Cada
              programa asignado se clona de forma profunda e independiente (INV-02) para
              que editar el maestro jamás altere la copia del atleta.
            </p>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="flex flex-col gap-5" aria-busy="true">
          <div className="h-28 rounded-2xl bg-subtle" />
          <div className="h-72 rounded-2xl bg-subtle" />
          <div className="h-72 rounded-2xl bg-subtle" />
        </div>
      ) : (
        <>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <form onSubmit={(e) => void handleCreateAthlete(e)} className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">Alta de atleta</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={LABEL_CLASS}>Nombre del atleta</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    data-testid="coach-athlete-name-input"
                    value={athleteName}
                    onChange={(e) => setAthleteName(e.target.value)}
                    placeholder="Ej. Lucía Gómez"
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className={LABEL_CLASS}>Objetivo principal (opcional)</span>
                  <input
                    type="text"
                    maxLength={REFLECTION_NOTES_MAX_LENGTH}
                    data-testid="coach-athlete-goal-input"
                    value={athleteGoal}
                    onChange={(e) => setAthleteGoal(e.target.value)}
                    placeholder="Ej. Fuerza en básicos"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
              <label className="block">
                <span className={LABEL_CLASS}>Notas iniciales (opcional)</span>
                <input
                  type="text"
                  maxLength={REFLECTION_NOTES_MAX_LENGTH}
                  data-testid="coach-athlete-notes-input"
                  value={athleteNotes}
                  onChange={(e) => setAthleteNotes(e.target.value)}
                  placeholder="Ej. Control de fatiga y técnica"
                  className={INPUT_CLASS}
                />
              </label>
              {athleteError ? (
                <p role="alert" className="text-sm font-medium text-danger">
                  {athleteError}
                </p>
              ) : null}
              {athleteStatus ? (
                <p role="status" className="text-sm text-positive">
                  {athleteStatus}
                </p>
              ) : null}
              <Button type="submit" data-testid="create-athlete-btn">
                Crear atleta
              </Button>
            </form>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-foreground">
              Cartera de atletas ({clients.length})
            </h2>
            {clients.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                Aún no hay atletas registrados. Da de alta el primero arriba.
              </p>
            ) : (
              <ul className="mt-3 space-y-2" aria-label="Lista de atletas">
                {clients.map((client) => {
                  const isSelected = selectedClient?.id === client.id;
                  return (
                    <li
                      key={client.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <Button
                        variant={isSelected ? "primary" : "secondary"}
                        data-testid={`select-athlete-${client.id}`}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedClientId(client.id)}
                        className="min-w-0 flex-1 justify-between text-left"
                      >
                        <span className="truncate font-semibold">{client.name}</span>
                        <span className="shrink-0 text-xs opacity-90">
                          {client.assignments.length} prog. · {client.checkIns.length}{" "}
                          check-in
                        </span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Eliminar atleta ${client.name}`}
                        onClick={() => void handleDeleteAthlete(client.id)}
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {selectedClient && checkInSummary ? (
            <section
              aria-label={`Detalle de ${selectedClient.name}`}
              className="space-y-5 rounded-2xl border border-border bg-surface p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-foreground">
                    {selectedClient.name}
                  </h2>
                  {selectedClient.goal ? (
                    <p className="mt-1 wrap-break-word text-sm text-foreground-secondary">
                      <strong>Objetivo:</strong> {selectedClient.goal}
                    </p>
                  ) : null}
                  {selectedClient.notes ? (
                    <p className="mt-0.5 wrap-break-word text-xs text-muted">
                      {selectedClient.notes}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {checkInSummary.latestReadiness &&
                  checkInSummary.latestReadiness.status !== "incomplete" ? (
                    <StatusBadge
                      tone={readinessTone(checkInSummary.latestReadiness.status)}
                      symbol={
                        checkInSummary.latestReadiness.score !== null
                          ? `${checkInSummary.latestReadiness.score}%`
                          : undefined
                      }
                      label={READINESS_STATUS_LABELS[checkInSummary.latestReadiness.status]}
                    />
                  ) : null}
                  {checkInSummary.averageAdherencePct !== null ? (
                    <StatusBadge
                      tone="accent"
                      symbol={`${checkInSummary.averageAdherencePct}%`}
                      label="Adherencia"
                    />
                  ) : null}
                </div>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-foreground">
                  Asignación de programa (copia independiente INV-02)
                </h3>
                {programs.length === 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-muted">
                      No hay programas guardados todavía. Crea el programa periodizado
                      base para poder clonarlo y asignarlo.
                    </p>
                    <Button
                      variant="secondary"
                      data-testid="coach-seed-program-btn"
                      onClick={() => void handleSeedProgram()}
                    >
                      Crear programa periodizado base
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="min-w-0 flex-1">
                      <span className={LABEL_CLASS}>Programa maestro</span>
                      <select
                        data-testid="coach-program-select"
                        value={effectiveProgramId}
                        onChange={(e) => setSelectedProgramId(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        {programs.map((program) => (
                          <option key={program.id} value={program.id}>
                            {program.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      variant="primary"
                      data-testid="assign-program-btn"
                      onClick={() => void handleAssignProgram()}
                    >
                      Asignar copia al atleta
                    </Button>
                  </div>
                )}

                {assignStatus ? (
                  <p role="status" className="text-xs text-positive">
                    {assignStatus}
                  </p>
                ) : null}

                <ul
                  data-testid="athlete-assignments-list"
                  className="space-y-2"
                  aria-label="Programas asignados"
                >
                  {selectedClient.assignments.length === 0 ? (
                    <li className="text-xs text-muted">
                      Sin programas asignados todavía.
                    </li>
                  ) : (
                    selectedClient.assignments.map((assignment) => (
                      <li
                        key={assignment.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-subtle px-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="wrap-break-word font-medium text-foreground">
                            {assignment.programName}
                          </p>
                          <p className="text-xs text-muted">
                            Asignado el{" "}
                            {new Date(assignment.assignedAt).toLocaleDateString("es-MX")}
                          </p>
                        </div>
                        <Link
                          href="/app/programs"
                          prefetch={false}
                          className={buttonVariants({ variant: "ghost" })}
                        >
                          Ver en Programas
                        </Link>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center gap-2">
                  <ClipboardCheck aria-hidden="true" className="h-4 w-4 text-accent" />
                  <h3 className="text-sm font-semibold text-foreground">
                    Check-in del atleta
                  </h3>
                </div>
                <form onSubmit={(e) => void handleSaveCheckIn(e)} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(
                      [
                        ["sleep", "Sueño (1–5)", ciSleep, setCiSleep, "checkin-sleep-select"],
                        [
                          "energy",
                          "Energía (1–5)",
                          ciEnergy,
                          setCiEnergy,
                          "checkin-energy-select",
                        ],
                        [
                          "soreness",
                          "Recuperación (1–5)",
                          ciSoreness,
                          setCiSoreness,
                          "checkin-soreness-select",
                        ],
                      ] as const
                    ).map(([key, label, value, setter, testId]) => (
                      <label key={key} className="block">
                        <span className={LABEL_CLASS}>{label}</span>
                        <select
                          data-testid={testId}
                          value={value}
                          onChange={(e) => setter(e.target.value)}
                          className={INPUT_CLASS}
                        >
                          <option value="">Sin registrar</option>
                          <option value="1">1</option>
                          <option value="2">2</option>
                          <option value="3">3</option>
                          <option value="4">4</option>
                          <option value="5">5</option>
                        </select>
                      </label>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className={LABEL_CLASS}>Adherencia semanal (%)</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        data-testid="checkin-adherence-input"
                        value={ciAdherence}
                        onChange={(e) => setCiAdherence(e.target.value)}
                        placeholder="Ej. 92"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="block">
                      <span className={LABEL_CLASS}>
                        Peso corporal ({prefs.weightUnit})
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        data-testid="checkin-weight-input"
                        value={ciWeight}
                        onChange={(e) => setCiWeight(e.target.value)}
                        placeholder={prefs.weightUnit === "kg" ? "Ej. 62.5" : "Ej. 137.8"}
                        className={INPUT_CLASS}
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className={LABEL_CLASS}>Nota del check-in (opcional)</span>
                    <input
                      type="text"
                      maxLength={REFLECTION_NOTES_MAX_LENGTH}
                      data-testid="checkin-note-input"
                      value={ciNote}
                      onChange={(e) => setCiNote(e.target.value)}
                      placeholder="Ej. Buena adherencia semanal"
                      className={INPUT_CLASS}
                    />
                  </label>
                  {ciError ? (
                    <p role="alert" className="text-sm font-medium text-danger">
                      {ciError}
                    </p>
                  ) : null}
                  {ciStatus ? (
                    <p role="status" className="text-sm text-positive">
                      {ciStatus}
                    </p>
                  ) : null}
                  <Button
                    type="submit"
                    variant="secondary"
                    data-testid="save-checkin-btn"
                  >
                    Guardar check-in
                  </Button>
                </form>

                {selectedClient.checkIns.length > 0 ? (
                  <ul className="space-y-2" aria-label="Check-ins recientes">
                    {selectedClient.checkIns.map((ci) => {
                      const readiness = evaluateSessionReadiness({
                        sleep: ci.sleep,
                        energy: ci.energy,
                        soreness: ci.soreness,
                      });
                      return (
                        <li
                          key={ci.id}
                          className="rounded-xl border border-border bg-subtle p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-foreground">
                              {new Date(ci.recordedAt).toLocaleDateString("es-MX")}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {readiness.status !== "incomplete" ? (
                                <StatusBadge
                                  tone={readinessTone(readiness.status)}
                                  symbol={
                                    readiness.score !== null
                                      ? `${readiness.score}%`
                                      : undefined
                                  }
                                  label={READINESS_STATUS_LABELS[readiness.status]}
                                />
                              ) : null}
                              {ci.adherencePct !== null ? (
                                <span className="tabular-nums text-foreground-secondary">
                                  {ci.adherencePct} % adh.
                                </span>
                              ) : null}
                              {ci.bodyweightKg !== null ? (
                                <span className="tabular-nums text-foreground-secondary">
                                  {formatWeightDisplay(ci.bodyweightKg, prefs.weightUnit)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          {ci.note ? (
                            <p className="mt-1 wrap-break-word text-foreground-secondary">
                              {ci.note}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-foreground">
                  Feedback del entrenador
                </h3>
                <form
                  onSubmit={(e) => void handleSaveFeedback(e)}
                  className="space-y-3"
                >
                  <label className="block">
                    <span className={LABEL_CLASS}>Nueva nota de seguimiento</span>
                    <textarea
                      data-testid="coach-feedback-input"
                      maxLength={REFLECTION_NOTES_MAX_LENGTH}
                      rows={2}
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      placeholder="Ej. Subir 2.5 kg en sentadilla la semana 2"
                      className="mt-1 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted"
                    />
                  </label>
                  {feedbackError ? (
                    <p role="alert" className="text-sm font-medium text-danger">
                      {feedbackError}
                    </p>
                  ) : null}
                  {feedbackStatus ? (
                    <p role="status" className="text-sm text-positive">
                      {feedbackStatus}
                    </p>
                  ) : null}
                  <Button
                    type="submit"
                    variant="secondary"
                    data-testid="save-coach-feedback-btn"
                  >
                    Guardar feedback
                  </Button>
                </form>

                <ul
                  data-testid="coach-feedback-list"
                  className="space-y-2"
                  aria-label="Historial de feedback"
                >
                  {selectedClient.feedbackNotes.length === 0 ? (
                    <li className="text-xs text-muted">Sin notas de feedback aún.</li>
                  ) : (
                    selectedClient.feedbackNotes.map((note) => (
                      <li
                        key={note.id}
                        className="rounded-xl border border-border bg-subtle p-3 text-xs"
                      >
                        <p className="text-muted">
                          {new Date(note.createdAt).toLocaleString("es-MX", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                        <p className="mt-1 wrap-break-word text-sm text-foreground">
                          {note.text}
                        </p>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </section>
          ) : null}
        </>
      )}

      <footer className="rounded-2xl border border-border bg-subtle p-4 text-xs leading-relaxed text-foreground-secondary">
        {HEALTH_DISCLAIMER}
      </footer>
    </div>
  );
}
