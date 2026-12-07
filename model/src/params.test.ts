import type { GraphMakerState } from "@milaboratories/graph-maker";
import type { BlockParams } from "@platforma-open/milaboratories.repertoire-diversity-2.kind";
import type { PlDataTableStateV2, PlRef } from "@platforma-sdk/model";
import { createPlDataTableStateV2, createPlRef } from "@platforma-sdk/model";
import { describe, expect, test } from "vitest";
import { blockDataModel, defaultMetrics } from "./dataModel";
import { applyParams, templateParams } from "./params";
import type { BlockData } from "./types";

const upstream = "3f1c2b7a-0000-4000-8000-000000000001";
const reads: PlRef = createPlRef(upstream, "abundance/reads");
const umis: PlRef = createPlRef(upstream, "abundance/umis");
const labels: PlRef = createPlRef("3f1c2b7a-0000-4000-8000-000000000002", "subset/label");

const defaults = (): BlockData => blockDataModel.getDefaultData().data;

/** Params as the block receives them: they cross a JSON boundary, which drops undefined keys. */
const viaJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Table view state of a table that has been shown, unlike the default one. */
const tableState = (): PlDataTableStateV2 => {
  const state = createPlDataTableStateV2();
  return { ...state, pTableParams: { ...state.pTableParams, sourceId: "source-1" } };
};

/** Graph view state a user has edited. */
const graphState = (): GraphMakerState => ({
  title: "Diversity per donor",
  template: "box",
  currentTab: "axes",
});

/** A block configured by hand: an input with a subset, its own metric rows, a label and views. */
function filled(): BlockData {
  return {
    abundanceRef: reads,
    filterRef: labels,
    metrics: [
      {
        id: "m-chao1",
        type: "chao1",
        downsampling: { type: "top", n: 1000 },
        isExpanded: true,
      },
      {
        id: "m-gini",
        type: "gini",
        downsampling: { type: "hypergeometric", valueChooser: "fixed", n: 5000 },
        isExpanded: false,
      },
      // A row just added in the editor: no type chosen yet, downsampling half-filled.
      { id: "m-new", type: undefined, downsampling: {} },
    ],
    customBlockLabel: "Diversity, top clones",
    subtitleLabel: "Number of Reads / Label",
    tableState: tableState(),
    graphState: graphState(),
  };
}

/** Another block on another input, with view state of its own. */
function other(): BlockData {
  return {
    ...defaults(),
    abundanceRef: umis,
    metrics: [
      {
        id: "observed",
        type: "observed",
        downsampling: { type: "none" },
        isExpanded: true,
      },
    ],
    subtitleLabel: "Number of UMIs",
    graphState: { ...graphState(), title: "Other" },
  };
}

/** Params a template or an agent could write: another input, rows renamed, reordered, dropped. */
function reconfigured(): BlockParams {
  return viaJson({
    abundanceRef: umis,
    metrics: [
      {
        id: "m-gini",
        type: "inverseSimpson",
        downsampling: { type: "cumtop", n: 200 },
      },
      {
        id: "m-shannon",
        type: "shannonWiener",
        downsampling: { type: "hypergeometric", valueChooser: "auto" },
        isExpanded: true,
      },
    ],
    customBlockLabel: "Reconfigured",
  });
}

const datas: Record<string, () => BlockData> = { defaults, filled, other };
const paramSets: Record<string, () => BlockParams> = {
  empty: () => ({}),
  "template of the filled block": () => viaJson(templateParams(filled())),
  "template of the other block": () => viaJson(templateParams(other())),
  reconfigured,
};

describe("applyParams(d, templateParams(d)) is d", () => {
  for (const [name, data] of Object.entries(datas)) {
    test(name, () => {
      const d = data();
      expect(applyParams(d, viaJson(templateParams(d)))).toEqual(d);
    });
  }
});

describe("templateParams(applyParams(d, p)) does not depend on d", () => {
  for (const [paramsName, params] of Object.entries(paramSets)) {
    for (const [dataName, data] of Object.entries(datas)) {
      test(`${paramsName} onto ${dataName}`, () => {
        const p = params();
        expect(templateParams(applyParams(data(), p))).toEqual(
          templateParams(applyParams(defaults(), p)),
        );
      });
    }
  }
});

describe("applyParams", () => {
  test("onto the defaults, gives what init built from the same params", () => {
    const p = viaJson(templateParams(filled()));
    // The data `init(params)` built before the block declared `applyParams`.
    expect(applyParams(defaults(), p)).toEqual({
      abundanceRef: reads,
      filterRef: labels,
      metrics: filled().metrics,
      customBlockLabel: "Diversity, top clones",
      subtitleLabel: "",
      tableState: createPlDataTableStateV2(),
      graphState: defaults().graphState,
    });
  });

  test("onto the defaults, with no params, gives the defaults", () => {
    expect(applyParams(defaults(), {})).toEqual(defaults());
  });

  test("writes what the params leave out as the default", () => {
    const result = applyParams(filled(), {});
    expect(result.abundanceRef).toBeUndefined();
    expect(result.filterRef).toBeUndefined();
    expect(result.metrics).toEqual(defaultMetrics());
    expect(result.customBlockLabel).toBe("");
  });

  test("takes the metric rows as the params give them", () => {
    const p = reconfigured();
    const result = applyParams(filled(), p);
    expect(result.metrics).toEqual(p.metrics);
    expect(result.filterRef).toBeUndefined();
  });

  test("keeps an empty metric list empty", () => {
    expect(applyParams(filled(), viaJson({ metrics: [] })).metrics).toEqual([]);
  });

  test("keeps the table and graph view state", () => {
    const d = filled();
    const result = applyParams(d, reconfigured());
    expect(result.tableState).toEqual(d.tableState);
    expect(result.graphState).toEqual(d.graphState);
  });

  test("keeps the subtitle label while the input stays the same", () => {
    const d = filled();
    const p = viaJson({ ...templateParams(d), customBlockLabel: "", metrics: [] });
    expect(applyParams(d, p).subtitleLabel).toBe("Number of Reads / Label");
  });

  test("clears the subtitle label when the input changes", () => {
    const d = filled();
    expect(applyParams(d, reconfigured()).subtitleLabel).toBe("");
    const withoutSubset = viaJson({ ...templateParams(d), filterRef: undefined });
    expect(applyParams(d, withoutSubset).subtitleLabel).toBe("");
  });
});
