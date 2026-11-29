import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Button from "../ui/Button";
import StatusMessage from "../ui/StatusMessage";
import {
  applyImport,
  CsvError,
  exportCatalog,
  maxCsvBytes,
  previewImport,
  type ImportApplied,
  type ImportPreview,
} from "./catalogCsvApi";
import { t, tCount } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type Step =
  | { name: "start" }
  | { name: "working"; text: string }
  | { name: "preview"; fileName: string; csv: string; preview: ImportPreview }
  | { name: "done"; applied: ImportApplied };

const resultLabelKeys = {
  NEW: "adminCatalogCsv.result.NEW",
  UPDATE: "adminCatalogCsv.result.UPDATE",
  UNCHANGED: "adminCatalogCsv.result.UNCHANGED",
  ERROR: "adminCatalogCsv.result.ERROR",
} as const;

export default function AdminCatalogCsv() {
  useLanguage();
  const [step, setStep] = useState<Step>({ name: "start" });
  const [failure, setFailure] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  async function handleExport() {
    setFailure(null);
    setExporting(true);

    try {
      const csv = await exportCatalog();
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "samska-catalog.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setFailure(message(caught));
    } finally {
      setExporting(false);
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file === undefined) {
      return;
    }

    setFailure(null);

    if (file.size > maxCsvBytes) {
      setFailure(t("adminCatalogCsv.tooLarge"));
      return;
    }

    setStep({ name: "working", text: t("adminCatalogCsv.reading") });

    try {
      const csv = await readText(file);
      const preview = await previewImport(csv);
      setStep({ name: "preview", fileName: file.name, csv, preview });
    } catch (caught) {
      setFailure(message(caught));
      setStep({ name: "start" });
    }
  }

  async function handleConfirm(csv: string) {
    setFailure(null);
    setStep({ name: "working", text: "Importing..." });

    try {
      setStep({ name: "done", applied: await applyImport(csv) });
    } catch (caught) {
      setFailure(message(caught));
      setStep({ name: "start" });
    }
  }

  return (
    <section className="grid gap-5" aria-labelledby="csv-heading">
      <h1
        id="csv-heading"
        ref={headingRef}
        tabIndex={-1}
        className="text-[clamp(1.5rem,3vw,2.125rem)] tracking-[-0.025em] text-ink"
      >
        {t("adminCatalogCsv.catalogCSV")}
      </h1>
      {failure !== null ? <StatusMessage tone="error">{failure}</StatusMessage> : null}
      {step.name === "working" ? <StatusMessage tone="pending">{step.text}</StatusMessage> : null}
      {step.name === "start" ? (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="grid content-start gap-3 rounded-sm border-[1.5px] border-ink bg-surface p-5">
            <h2 className="text-lg text-ink">{t("adminCatalogCsv.export")}</h2>
            <p className="text-muted">{t("adminCatalogCsv.allProductsAsCSV")}</p>
            <div>
              <Button onClick={() => void handleExport()} disabled={exporting}>
                {t("adminCatalogCsv.exportCSV")}
              </Button>
            </div>
          </div>
          <div className="grid content-start gap-3 rounded-sm border-[1.5px] border-ink bg-surface p-5">
            <h2 className="text-lg text-ink">{t("adminCatalogCsv.import")}</h2>
            <p className="text-muted">{t("adminCatalogCsv.utf8UpTo")}</p>
            <label className="grid gap-1.5">
              <span className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted">
                {t("adminCatalogCsv.chooseACSVFile")}
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="min-h-11 w-full rounded-sm border-[1.5px] border-ink bg-surface px-3 py-2"
                onChange={(event) => void handleFile(event)}
              />
            </label>
          </div>
        </div>
      ) : null}
      {step.name === "preview" ? (
        <Review
          step={step}
          onConfirm={() => void handleConfirm(step.csv)}
          onCancel={() => setStep({ name: "start" })}
        />
      ) : null}
      {step.name === "done" ? (
        <div className="grid gap-3">
          <StatusMessage tone="success">
            {t("adminCatalogCsv.applied", {
              updated: step.applied.updated,
              created: step.applied.created,
              unchanged: step.applied.unchanged,
            })}
          </StatusMessage>
          <p className="flex gap-4">
            <a className="font-bold underline" href="/admin/audit-log">
              {t("adminCatalogCsv.viewAuditLog")}
            </a>
            <button
              type="button"
              className="font-bold underline"
              onClick={() => setStep({ name: "start" })}
            >
              {t("adminCatalogCsv.importAnotherFile")}
            </button>
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Review({
  step,
  onConfirm,
  onCancel,
}: {
  step: Extract<Step, { name: "preview" }>;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const { preview } = step;
  const blocked = preview.errors > 0;

  return (
    <div className="grid gap-4">
      {blocked ? (
        <StatusMessage tone="error">
          {tCount("adminCatalogCsv.errors", preview.errors)}
        </StatusMessage>
      ) : (
        <StatusMessage tone="success">
          {tCount("adminCatalogCsv.preview", preview.updated, {
            created: preview.created,
            unchanged: preview.unchanged,
          })}
        </StatusMessage>
      )}
      <div className="overflow-x-auto rounded-sm border-[1.5px] border-ink bg-surface">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="p-3 text-left font-mono text-xs text-muted">
            {tCount("adminCatalogCsv.rowCount", preview.rows.length, { file: step.fileName })}
          </caption>
          <thead>
            <tr className="border-b border-border font-mono text-xs uppercase tracking-[0.06em] text-muted">
              <th scope="col" className="p-2">
                {t("adminCatalogCsv.line")}
              </th>
              <th scope="col" className="p-2">
                {t("adminCatalogCsv.no")}
              </th>
              <th scope="col" className="p-2">
                {t("adminCatalogCsv.name")}
              </th>
              <th scope="col" className="p-2">
                {t("adminCatalogCsv.category")}
              </th>
              <th scope="col" className="p-2">
                {t("adminCatalogCsv.price")}
              </th>
              <th scope="col" className="p-2">
                {t("adminCatalogCsv.stock")}
              </th>
              <th scope="col" className="p-2">
                {t("adminCatalogCsv.result")}
              </th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.map((row) => (
              <tr key={row.line} className="border-b border-border align-top">
                <td className="p-2 font-mono">{row.line}</td>
                <td className="p-2 font-mono">{row.number}</td>
                <td className="p-2">{row.name}</td>
                <td className="p-2">{row.category}</td>
                <td className="p-2 font-mono">{row.price}</td>
                <td className="p-2 font-mono">{row.stock}</td>
                <td className="p-2">
                  <span className="rounded-[3px] border-[1.5px] border-ink px-1.5 font-mono text-xs font-semibold uppercase">
                    {t(resultLabelKeys[row.result])}
                  </span>
                  {row.message === "" ? null : (
                    <span className="ml-2 font-bold">{row.message}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-3">
        <Button onClick={onConfirm} disabled={blocked}>
          {t("adminCatalogCsv.confirmImport")}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          {t("adminCatalogCsv.cancel")}
        </Button>
      </div>
    </div>
  );
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new CsvError("invalid-file", t("adminCatalogCsv.cannotRead")));
    reader.readAsText(file, "utf-8");
  });
}

function message(error: unknown): string {
  if (error instanceof CsvError) {
    switch (error.kind) {
      case "invalid-file":
        return error.detail ?? t("adminCatalogCsv.notCatalog");
      case "has-errors":
        return t("adminCatalogCsv.hasErrors");
      case "forbidden":
        return t("adminCatalogCsv.forbidden");
      case "network":
        return t("adminCatalogCsv.network");
    }
  }

  return t("adminCatalogCsv.requestFailed");
}
