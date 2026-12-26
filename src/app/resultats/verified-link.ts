import { podiumChoices, type Answers, type CandidateModel, type Choice } from "../../lib/engine";

/** Le lien filtre les prix, sans élargir les critères ni garantir le stock. */
export function canShowVerifiedLink(answers: Answers, choices: Choice[], models: CandidateModel[], today: Date): boolean {
  if (answers.verifiedOnly || !choices.length || !choices.every(c => c.kind === "date")) return false;
  // La sélection économique et les alternatives par état ne prédisent pas le résultat du filtre.
  const target = podiumChoices({ ...answers, verifiedOnly: true }, models, today);
  return target.some(c => c.kind === "verifie" && c.total !== null && c.offer.stock !== "rupture");
}
