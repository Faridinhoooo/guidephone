import { expect, it } from "vitest";
import { additionalUseCases, USAGE_METRICS } from "../src/lib/quiz-usage";
import { effectiveWeights, type Answers, type Priority, type Usage } from "../src/lib/engine";

it("hides photo and video and uses only genuinely new qualities in the reported example", () => {
  expect(additionalUseCases({ priorities: ["photo", "video", "fluidite"], usage: "intensif" })).toEqual(["jeux", "media"]);
});
it("keeps uses whose secondary qualities are not yet covered", () => {
  expect(additionalUseCases({ priorities: ["photo", "video", "fluidite"], usage: "moyen" })).toEqual(["jeux", "media", "travail", "appels"]);
  expect(additionalUseCases({ priorities: ["ecran", "autonomie", "jeux"], usage: "intensif" })).toEqual(["photo", "video"]);
});
it("does not count hidden uses twice or change effective quality and profile weights", () => {
  const qualities: Priority[] = ["photo", "video", "fluidite", "autonomie", "ecran", "jeux", "prix", "longevite", "resistance"];
  for (const p1 of qualities) for (const p2 of qualities.filter(x => x !== p1)) for (const p3 of qualities.filter(x => x !== p1 && x !== p2)) {
    for (const usage of ["leger", "moyen", "intensif"] as Usage[]) {
      const priorities = [p1, p2, p3];
      const a: Answers = { budget: 600, conditions: ["neuf"], os: "android", priorities, usage, usages: Object.keys(USAGE_METRICS) as Answers["usages"] };
      const visible = additionalUseCases(a);
      const old = effectiveWeights(a);
      const revised = effectiveWeights({ ...a, usages: visible });
      expect(revised.quality).toEqual(old.quality);
      expect(revised.profile).toEqual(old.profile);
    }
  }
});
