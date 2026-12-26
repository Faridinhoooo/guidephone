import { describe, expect, it } from "vitest";
import { sizeClass, sizeDistance } from "../src/lib/size";
import { meetsModelRequirements, podiumChoices, type Answers } from "../src/lib/engine";
import { modelTier } from "../src/lib/pistes";
import { phoneA, TODAY } from "./fixtures";

describe("Questionnaire : pliables livre et clapet", () => {
  const ask: Answers = { budget: 400, conditions: ["neuf"], priorities: ["fluidite"], os: "any" };
  const flip = { ...phoneA, form_factor: "clapet" };
  const book = { ...phoneA, form_factor: "pliable" };

  it.each([undefined, 6.1, 6.5, 6.9])("diagonale %s, y compris inconnue", (screen_in) => {
    for (const phone of [flip, book]) {
      const m = { ...phone, specs: { screen_in } };
      expect(sizeClass(m)).toBe("pliable");
      expect(modelTier(m)).toBe("pliable");
      expect(sizeDistance(m, "pliable")).toBe(0);
      for (const size of ["grand", "standard", "compact"] as const) expect(sizeDistance(m, size)).toBeNull();
    }
    expect(sizeDistance(phoneA, "pliable")).toBeNull();
  });

  it.each([true, false])("exclusivité dans les deux sens, strict %s", (sizeStrict) => {
    const a = { ...ask, size: "pliable" as const, sizeStrict };
    for (const m of [flip, book]) {
      expect(meetsModelRequirements(m, a)).toBe(true);
      for (const size of [undefined, "compact", "standard", "grand"] as const)
        expect(meetsModelRequirements(m, { ...ask, size, sizeStrict })).toBe(false);
      expect(podiumChoices(a, [phoneA, m], TODAY).map(c => c.model.form_factor)).toEqual([m.form_factor]);
    }
    expect(meetsModelRequirements(phoneA, ask)).toBe(true);
    expect(podiumChoices(a, [phoneA], TODAY)).toEqual([]);
    expect(podiumChoices({ ...a, budget: 379 }, [flip], TODAY)).toEqual([]);
  });
});
