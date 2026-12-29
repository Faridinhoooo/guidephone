import type { Answers, Priority, UseCase } from "./engine";

/** Critères mesurés associés à chaque usage déclaré. */
export const USAGE_METRICS: Record<UseCase, Priority[]> = {
  // « appels » : l'autonomie seulement. Le prix n'est jamais une qualité implicite (priorité prix ou mode économie).
  photo: ["photo"], video: ["video"], jeux: ["jeux"], media: ["ecran", "autonomie"], travail: ["fluidite", "autonomie"], appels: ["autonomie"],
};

/** Only show options that can add a quality not already requested by earlier questions. */
export function additionalUseCases(answers: Pick<Answers, "priorities" | "usage" | "forWho">): UseCase[] {
  const covered = new Set<Priority>(answers.priorities.slice(0, 3));
  if (answers.usage === "intensif") { covered.add("fluidite"); covered.add("autonomie"); }
  if (answers.forWho === "enfant") covered.add("resistance");
  if (answers.forWho === "senior") covered.add("autonomie");
  return (Object.keys(USAGE_METRICS) as UseCase[]).filter((use) => USAGE_METRICS[use].some((quality) => !covered.has(quality)));
}
