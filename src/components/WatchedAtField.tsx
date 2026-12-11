"use client";

import { useState } from "react";
import {
  MONTH_LABELS_SHORT,
  daysInMonth,
  packWatchedAt,
  parseWatchedParts,
  type WatchedPrecision,
} from "@/lib/emotions";

type Props = {
  value: string;
  precision: WatchedPrecision | null;
  onChange: (next: { date: string; precision: WatchedPrecision | null }) => void;
  releaseYear?: string | null;
};

const PRECISIONS: { id: WatchedPrecision; label: string }[] = [
  { id: "day", label: "Dia" },
  { id: "month", label: "Mês" },
  { id: "year", label: "Ano" },
];

function yearOptions(releaseYear?: string | null): number[] {
  const now = new Date().getFullYear();
  const release = Number(releaseYear);
  const start = Number.isFinite(release) && release >= 1888 ? release : 1920;
  const years: number[] = [];
  for (let y = now; y >= start; y -= 1) years.push(y);
  return years;
}

export function WatchedAtField({
  value,
  precision,
  onChange,
  releaseYear,
}: Props) {
  const parts = parseWatchedParts(value, precision);
  const [draftPrecision, setDraftPrecision] = useState<WatchedPrecision>(
    parts.precision ?? "day",
  );
  const mode = value ? (parts.precision ?? "day") : draftPrecision;
  const years = yearOptions(releaseYear);
  const year = parts.year || years[0] || new Date().getFullYear();
  const month = parts.month || 1;
  const maxDay = daysInMonth(year, month);
  const day = Math.min(parts.day || 1, maxDay);

  function emit(
    nextPrecision: WatchedPrecision,
    nextYear: number,
    nextMonth: number,
    nextDay: number,
  ) {
    setDraftPrecision(nextPrecision);
    onChange({
      precision: nextPrecision,
      date: packWatchedAt(nextPrecision, nextYear, nextMonth, nextDay),
    });
  }

  function setMode(next: WatchedPrecision) {
    setDraftPrecision(next);
    if (!value) return;
    emit(next, year, month, day);
  }

  function clear() {
    setDraftPrecision("day");
    onChange({ date: "", precision: null });
  }

  return (
    <fieldset className="rate-form__fieldset watched-at-field">
      <legend>Quando assistiu</legend>
      <div className="rate-form__rewatch" role="group" aria-label="Precisão da data">
        {PRECISIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`rate-chip${mode === opt.id ? " is-active" : ""}`}
            aria-pressed={mode === opt.id}
            onClick={() => setMode(opt.id)}
          >
            {opt.label}
          </button>
        ))}
        {value ? (
          <button
            type="button"
            className="rate-chip rate-chip--ghost"
            onClick={clear}
          >
            Limpar
          </button>
        ) : null}
      </div>

      <div className="watched-at-field__picks">
        <label className="watched-at-field__pick">
          <span className="watched-at-field__pick-label">Ano</span>
          <select
            className="watched-at-field__select"
            value={value ? String(year) : ""}
            aria-label="Ano em que assistiu"
            onChange={(e) => {
              const nextYear = Number(e.target.value);
              if (!Number.isFinite(nextYear)) return;
              emit(mode, nextYear, month, day);
            }}
          >
            <option value="" disabled>
              Ano
            </option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>

        {mode === "day" || mode === "month" ? (
          <label className="watched-at-field__pick">
            <span className="watched-at-field__pick-label">Mês</span>
            <select
              className="watched-at-field__select"
              value={value ? String(month) : ""}
              aria-label="Mês em que assistiu"
              onChange={(e) => {
                const nextMonth = Number(e.target.value);
                if (!Number.isFinite(nextMonth)) return;
                emit(mode, year, nextMonth, day);
              }}
            >
              <option value="" disabled>
                Mês
              </option>
              {MONTH_LABELS_SHORT.map((label, index) => (
                <option key={label} value={index + 1}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {mode === "day" ? (
          <label className="watched-at-field__pick">
            <span className="watched-at-field__pick-label">Dia</span>
            <select
              className="watched-at-field__select"
              value={value ? String(day) : ""}
              aria-label="Dia em que assistiu"
              onChange={(e) => {
                const nextDay = Number(e.target.value);
                if (!Number.isFinite(nextDay)) return;
                emit("day", year, month, nextDay);
              }}
            >
              <option value="" disabled>
                Dia
              </option>
              {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {String(d).padStart(2, "0")}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <p className="watched-at-field__hint muted">
        {mode === "year"
          ? "Só o ano — útil para filmes antigos."
          : mode === "month"
            ? "Mês e ano, sem dia exato."
            : "Data completa (dia, mês e ano)."}
      </p>
    </fieldset>
  );
}
