import type { Draft } from "../../_components/bid-draft";
import { type ActionResult, type Problems, settle } from "@/lib/action-result";
import { filmScore } from "@/lib/game/score";

/** The largest gross films.gross_m (numeric(8, 2)) holds. */
const MOST_GROSS = 999_999.99;

/** A field as typed. The value is null when it is empty, or has a problem. */
type Read = { value: number | null; problem?: string };

function readGross(text: string): Read {
  const gross = text.trim().replace(/^\$/, "");
  if (!gross) return { value: null };
  if (!/^\d+(\.\d{1,2})?$/.test(gross)) {
    return {
      value: null,
      problem: "Enter the gross in millions, like 81.4, with at most 2 decimals.",
    };
  }
  if (Number(gross) > MOST_GROSS) return { value: null, problem: "That gross is too large." };
  return { value: Number(gross) };
}

function readMeter(text: string): Read {
  const meter = text.trim().replace(/%$/, "");
  if (!meter) return { value: null };
  if (!/^\d+$/.test(meter) || Number(meter) > 100) {
    return { value: null, problem: "Enter the Tomatometer as a whole number from 0 to 100." };
  }
  return { value: Number(meter) };
}

/** Each film's row, from its fields `gross-<film id>` and `meter-<film id>`. */
const readRows = (form: FormData) =>
  [...form.keys()]
    .filter((name) => name.startsWith("gross-"))
    .map((name) => {
      const id = name.slice("gross-".length);
      return {
        id,
        gross: readGross(String(form.get(name))),
        meter: readMeter(String(form.get(`meter-${id}`) ?? "")),
      };
    });

const isBlank = ({ value, problem }: Read) => value === null && !problem;

/**
 * What is wrong with a week's scores as typed. `scored` holds the films with a
 * saved gross, which can be corrected but not cleared. Checked here because the
 * database's own refusal of a bad number is a constraint error, which players
 * never see.
 */
export function scoreProblems(form: FormData, scored: ReadonlySet<string>): Problems {
  const problems: Problems = {};
  for (const { id, gross, meter } of readRows(form)) {
    const missing = isBlank(gross) && (!isBlank(meter) || scored.has(id));
    const grossProblem = missing ? "Enter the opening weekend gross." : gross.problem;
    if (grossProblem) problems[`gross-${id}`] = grossProblem;
    if (meter.problem) problems[`meter-${id}`] = meter.problem;
  }
  return problems;
}

/**
 * Every row of a week's scores, or the first problem. A blank row is passed on:
 * only the database knows, under its lock, whether that film has a gross by now.
 */
export const readScores = (
  form: FormData
): ActionResult<{ film_id: string; gross_m: number | null; tomatometer: number | null }[]> =>
  settle({
    problems: scoreProblems(form, new Set()),
    data: readRows(form).map(({ id, gross, meter }) => ({
      film_id: id,
      gross_m: gross.value,
      tomatometer: meter.value,
    })),
  });

/** A row's points as typed: "pending" for a gross alone, null when it can't be scored. */
export function typedPoints(gross: string, meter: string): number | "pending" | null {
  const { value: grossM } = readGross(gross);
  const { value: tomatometer, problem } = readMeter(meter);
  if (grossM === null || problem) return null;
  return filmScore(grossM, tomatometer) ?? "pending";
}

export type FilmScore = {
  id: string;
  title: string;
  gross_m: number | null;
  tomatometer: number | null;
};

const differs = ({ value, problem }: Read, saved: number | null) =>
  !!problem || value !== saved;

/** Whether a number typed for one of these films differs from the saved one. */
export const unsavedScores = (draft: Draft, films: Omit<FilmScore, "title">[]) =>
  films.some(({ id, gross_m, tomatometer }) => {
    const gross = draft[`gross-${id}`];
    const meter = draft[`meter-${id}`];
    return (
      (gross !== undefined && differs(readGross(gross), gross_m)) ||
      (meter !== undefined && differs(readMeter(meter), tomatometer))
    );
  });
