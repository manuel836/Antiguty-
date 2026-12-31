"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, RotateCcw, Upload } from "lucide-react";
import { ensureCatalogSeeded } from "@/entities/exercise/lib/catalog-seed";
import {
  buildCsvImportPlan,
  detectCsvSourceFormat,
  parseCsvRows,
  parseFullBackupJson,
  type CsvImportPlan,
  type FullBackupRestorePlan,
} from "@/entities/session/lib/data-portability";
import {
  commitCsvImportOffline,
  exportAllUserDataOffline,
  localDb,
  restoreFullBackupOffline,
} from "@/shared/db/local-db";
import {
  saveLocalPreferences,
  useLocalPreferences,
  type LocalUserPreferences,
} from "@/shared/lib/preferences";
import type { WeightUnit } from "@/shared/lib/units";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { notifyOutboxChanged } from "@/widgets/app-shell/app-shell";

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function DataPortabilityPanel() {
  const prefs = useLocalPreferences();
  const [sourceUnit, setSourceUnit] = useState<WeightUnit>("kg");
  const [rawCsv, setRawCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewPlan, setPreviewPlan] = useState<CsvImportPlan | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [backupPlan, setBackupPlan] = useState<FullBackupRestorePlan | null>(null);
  const [backupFileName, setBackupFileName] = useState<string | null>(null);
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const importingRef = useRef(false);
  const restoringRef = useRef(false);

  const buildPreview = async (csvContent: string, unit: WeightUnit) => {
    setErrorMsg(null);
    setImportStatus(null);
    await ensureCatalogSeeded(localDb);
    const catalog = await localDb.exercises.toArray();
    const plan = buildCsvImportPlan(csvContent, {
      sourceUnit: unit,
      catalog,
    });
    setPreviewPlan(plan);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setRawCsv(text);

    const parsed = parseCsvRows(text);
    const detected = parsed[0]
      ? detectCsvSourceFormat(parsed[0])
      : { suggestedUnit: sourceUnit };
    // Preserva la selección explícita si el usuario ya cambió manualmente antes; solo sugiere si el CSV indica lbs claramente.
    const effectiveUnit: WeightUnit =
      detected.suggestedUnit === "lb" ? "lb" : sourceUnit;
    setSourceUnit(effectiveUnit);
    await buildPreview(text, effectiveUnit);
  };

  const handleUnitSelect = async (unit: WeightUnit) => {
    setSourceUnit(unit);
    if (rawCsv) {
      await buildPreview(rawCsv, unit);
    }
  };

  const handleConfirmImport = async () => {
    if (importingRef.current || !previewPlan || previewPlan.totalSetRows === 0) {
      return;
    }
    importingRef.current = true;
    try {
      const res = await commitCsvImportOffline(localDb, previewPlan);
      notifyOutboxChanged();
      setImportStatus(
        `Importación completada: ${res.sessionsAdded} sesiones, ${res.setsAdded} series y ${res.customExercisesAdded} ejercicios personalizados normalizados a kg.`,
      );
      setPreviewPlan(null);
      setRawCsv(null);
      setFileName(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la importación en el almacenamiento local.",
      );
    } finally {
      importingRef.current = false;
    }
  };

  const handleExportJson = async () => {
    const dateSlug = new Date().toISOString().slice(0, 10);
    const exported = await exportAllUserDataOffline(
      localDb,
      prefs as unknown as Record<string, unknown>,
    );
    triggerDownload(
      exported.json,
      `ironledger-backup-${dateSlug}.json`,
      "application/json;charset=utf-8",
    );
    setExportStatus(
      `Respaldo JSON descargado (${exported.counts.sessions} sesiones, ${exported.counts.sets} series).`,
    );
  };

  const handleExportCsv = async () => {
    const dateSlug = new Date().toISOString().slice(0, 10);
    const exported = await exportAllUserDataOffline(
      localDb,
      prefs as unknown as Record<string, unknown>,
    );
    triggerDownload(
      exported.csv,
      `ironledger-sets-${dateSlug}.csv`,
      "text/csv;charset=utf-8",
    );
    setExportStatus(
      `CSV histórico descargado en kg (${exported.counts.sets} series).`,
    );
  };

  const handleBackupFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setRestoreError(null);
    setRestoreStatus(null);
    setBackupFileName(file.name);
    const text = await file.text();
    const plan = parseFullBackupJson(text);
    if (!plan.valid) {
      setBackupPlan(null);
      setRestoreError(plan.error ?? "Respaldo JSON inválido.");
      return;
    }
    setBackupPlan(plan);
  };

  const handleConfirmJsonRestore = async () => {
    if (restoringRef.current || !backupPlan || !backupPlan.valid) {
      return;
    }
    restoringRef.current = true;
    setRestoreError(null);
    try {
      const res = await restoreFullBackupOffline(localDb, backupPlan);
      if (backupPlan.preferences) {
        saveLocalPreferences(
          backupPlan.preferences as Partial<LocalUserPreferences>,
        );
      }
      notifyOutboxChanged();
      setRestoreStatus(
        `Respaldo restaurado: ${res.restoredCount} registros (${res.sessions} sesiones, ${res.sets} series, ${res.programs} programas).`,
      );
      setBackupPlan(null);
      setBackupFileName(null);
    } catch (err) {
      setRestoreError(
        err instanceof Error
          ? err.message
          : "No se pudo restaurar el respaldo JSON.",
      );
    } finally {
      restoringRef.current = false;
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-foreground">
          Portabilidad de datos
        </h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          Tus datos te pertenecen. Importa CSV de Strong o Hevy normalizados a{" "}
          <strong>kg</strong> o descarga un respaldo completo sin suscripción.
        </p>
      </div>

      <div className="space-y-4 rounded-xl bg-subtle/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Importador CSV (Strong / Hevy)
            </h3>
            <p className="text-xs text-muted">
              Selecciona la unidad original del archivo antes de confirmar.
            </p>
          </div>
          <div className="flex gap-2" role="group" aria-label="Unidad de origen del CSV">
            <Button
              variant={sourceUnit === "kg" ? "primary" : "secondary"}
              aria-pressed={sourceUnit === "kg"}
              data-testid="csv-unit-kg"
              onClick={() => void handleUnitSelect("kg")}
            >
              Origen kg
            </Button>
            <Button
              variant={sourceUnit === "lb" ? "primary" : "secondary"}
              aria-pressed={sourceUnit === "lb"}
              data-testid="csv-unit-lb"
              onClick={() => void handleUnitSelect("lb")}
            >
              Origen lb
            </Button>
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-foreground-secondary">
            <Upload aria-hidden="true" className="h-3.5 w-3.5" />
            Archivo CSV (.csv)
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            data-testid="csv-file-input"
            onChange={(e) => void handleFileChange(e)}
            className="min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-accent-fill file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-on-accent"
          />
        </label>

        {errorMsg ? (
          <p role="alert" className="text-sm text-danger">
            {errorMsg}
          </p>
        ) : null}

        {importStatus ? (
          <div
            data-testid="csv-import-success"
            role="status"
            className="rounded-xl border border-positive/40 bg-surface p-3 text-sm text-foreground"
          >
            <StatusBadge tone="positive" symbol="✓" label="Importado" />
            <p className="mt-1.5">{importStatus}</p>
          </div>
        ) : null}

        {previewPlan ? (
          <div
            data-testid="csv-import-preview"
            className="space-y-3 rounded-xl border border-border-strong bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  tone="accent"
                  label={`Formato: ${previewPlan.detectedFormat.toUpperCase()}`}
                />
                <StatusBadge
                  tone="neutral"
                  symbol={previewPlan.sourceUnit}
                  label="→ kg"
                />
                {fileName ? (
                  <span className="text-xs text-muted">{fileName}</span>
                ) : null}
              </div>
              <Button
                variant="primary"
                data-testid="confirm-csv-import-btn"
                disabled={previewPlan.totalSetRows === 0}
                onClick={() => void handleConfirmImport()}
              >
                <FileSpreadsheet aria-hidden="true" className="h-4 w-4" />
                Confirmar importación
              </Button>
            </div>

            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg bg-subtle/75 p-2.5">
                <dt className="text-[11px] text-muted">Series</dt>
                <dd className="font-mono text-lg font-bold tabular-nums text-foreground">
                  {previewPlan.totalSetRows}
                </dd>
              </div>
              <div className="rounded-lg bg-subtle/75 p-2.5">
                <dt className="text-[11px] text-muted">Sesiones</dt>
                <dd className="font-mono text-lg font-bold tabular-nums text-foreground">
                  {previewPlan.sessionCount}
                </dd>
              </div>
              <div className="rounded-lg bg-subtle/75 p-2.5">
                <dt className="text-[11px] text-muted">En catálogo</dt>
                <dd className="font-mono text-lg font-bold tabular-nums text-positive">
                  {previewPlan.matchedExerciseCount}
                </dd>
              </div>
              <div className="rounded-lg bg-subtle/75 p-2.5">
                <dt className="text-[11px] text-muted">Nuevos (custom)</dt>
                <dd className="font-mono text-lg font-bold tabular-nums text-warning">
                  {previewPlan.newCustomExercises.length}
                </dd>
              </div>
            </dl>

            {previewPlan.sampleRows.length > 0 ? (
              <div
                tabIndex={0}
                role="region"
                aria-label="Vista previa de filas normalizadas a kg"
                className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted">
                      <th className="py-1.5 pr-2 font-medium">Sesión</th>
                      <th className="py-1.5 pr-2 font-medium">Ejercicio</th>
                      <th className="py-1.5 pr-2 font-medium">Tipo</th>
                      <th className="py-1.5 pr-2 font-medium">Peso (kg)</th>
                      <th className="py-1.5 font-medium">Reps</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewPlan.sampleRows.map((row) => (
                      <tr
                        key={`${row.rowNumber}-${row.exerciseName}`}
                        className="border-b border-border/60 font-mono tabular-nums text-foreground"
                      >
                        <td className="py-1.5 pr-2 font-sans">{row.sessionTitle}</td>
                        <td className="py-1.5 pr-2 font-sans">
                          {row.exerciseName}
                          {!row.matchedCatalog ? " (custom)" : ""}
                        </td>
                        <td className="py-1.5 pr-2 font-sans">
                          {row.isWarmup ? "Calent." : "Trabajo"}
                        </td>
                        <td className="py-1.5 pr-2">
                          {row.weightKg !== null ? `${row.weightKg.toFixed(2)} kg` : "—"}
                        </td>
                        <td className="py-1.5">{row.reps ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {previewPlan.errors.length > 0 ? (
              <p className="text-xs text-warning">
                Avisos: {previewPlan.errors.slice(0, 3).join(" · ")}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-3 rounded-xl bg-subtle/75 p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Exportación completa de datos
          </h3>
          <p className="text-xs text-muted">
            Respaldo local completo en JSON o tabla histórica de series normalizadas a kg.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            data-testid="export-json-btn"
            onClick={() => void handleExportJson()}
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            Exportar respaldo JSON
          </Button>
          <Button
            variant="secondary"
            data-testid="export-csv-btn"
            onClick={() => void handleExportCsv()}
          >
            <FileSpreadsheet aria-hidden="true" className="h-4 w-4" />
            Exportar series CSV (kg)
          </Button>
        </div>
        {exportStatus ? (
          <p role="status" className="text-xs text-positive">
            {exportStatus}
          </p>
        ) : null}
      </div>

      <div className="space-y-3 rounded-xl bg-subtle/75 p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Restaurar respaldo JSON de IronLedger
          </h3>
          <p className="text-xs text-muted">
            Importa un archivo <code>ironledger-backup-*.json</code> fusionando tus datos
            por identificador único sin duplicar sesiones.
          </p>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-subtle">
          <RotateCcw aria-hidden="true" className="h-4 w-4 text-accent" />
          <span>
            {backupFileName
              ? `Respaldo seleccionado: ${backupFileName}`
              : "Seleccionar respaldo .json"}
          </span>
          <input
            type="file"
            accept=".json,application/json"
            data-testid="json-backup-input"
            onChange={(e) => void handleBackupFileChange(e)}
            className="sr-only"
          />
        </label>

        {restoreError ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {restoreError}
          </p>
        ) : null}

        {restoreStatus ? (
          <p role="status" className="text-xs text-positive">
            {restoreStatus}
          </p>
        ) : null}

        {backupPlan && backupPlan.valid ? (
          <div className="space-y-3 rounded-xl border border-border bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-foreground-secondary">
                Listo para restaurar{" "}
                <strong className="font-mono tabular-nums text-foreground">
                  {backupPlan.totalRecords}
                </strong>{" "}
                registros ({backupPlan.sessions.length} sesiones,{" "}
                {backupPlan.sets.length} series, {backupPlan.programs.length} programas).
              </p>
              <Button
                variant="primary"
                data-testid="confirm-json-restore-btn"
                disabled={backupPlan.totalRecords === 0}
                onClick={() => void handleConfirmJsonRestore()}
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                Restaurar respaldo
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
