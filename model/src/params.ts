import type { BlockParams } from "@platforma-open/milaboratories.repertoire-diversity-2.kind";
import type { PlRef } from "@platforma-sdk/model";
import { plRefsEqual } from "@platforma-sdk/model";
import { defaultMetrics } from "./dataModel";
import type { BlockData } from "./types";

/**
 * Inverse of the kind's init-params contract: the input, the metric rows and
 * the subtitle -- the fields a user sets by hand. Unlike `args` the rows are
 * projected as STORED (`MetricUI[]`, ids and disclosure included), not stripped
 * to `Metric[]`: this is the user's configuration, not the run's.
 * `subtitleLabel` is the abundance's label as the source project's result pool
 * shows it, and the table / graph states are view state; neither is
 * configuration a template carries.
 */
export function templateParams(data: BlockData): BlockParams {
  return {
    abundanceRef: data.abundanceRef,
    filterRef: data.filterRef,
    metrics: data.metrics,
    customBlockLabel: data.customBlockLabel,
  };
}

/**
 * Puts params onto block data -- the inverse of {@link templateParams}.
 *
 * Every field the params describe is written from them, and one they leave out
 * is the default: no input, the default metric set, no custom label. The metric
 * rows are the params' own, whole: a row carries nothing the params do not
 * describe, so none is matched against the current rows.
 *
 * The table and graph view state is kept. So is `subtitleLabel` while the input
 * stays the same; a new input clears it, since it names the old input and only
 * the UI can look up the new one.
 */
export function applyParams(data: BlockData, params: BlockParams): BlockData {
  const sameInput =
    sameRef(data.abundanceRef, params.abundanceRef) && sameRef(data.filterRef, params.filterRef);
  return {
    ...data,
    abundanceRef: params.abundanceRef,
    filterRef: params.filterRef,
    metrics: params.metrics ?? defaultMetrics(),
    customBlockLabel: params.customBlockLabel ?? "",
    subtitleLabel: sameInput ? data.subtitleLabel : "",
  };
}

// Internals

function sameRef(a: PlRef | undefined, b: PlRef | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return plRefsEqual(a, b, true);
}
