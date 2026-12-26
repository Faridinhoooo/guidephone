import { expect, it } from "vitest";
import { canShowVerifiedLink } from "../src/app/resultats/verified-link";
import { parseAnswers, withPatch } from "../src/lib/answers";
import { podiumChoices, type Answers, type Choice } from "../src/lib/engine";
import { model, offer, TODAY } from "./fixtures";

const a: Answers = { budget: 400, conditions: ["neuf"], priorities: ["prix", "photo"], os: "any" };
const phone = (stock: string) => model({
  id: "recent", specs: { chip_score: 50, ois: true }, configs: [{
    id: "recent-128", storage_gb: 128, ram_gb: 8,
    offers: [offer({ id: "r", price: 250, stock, capacity_status: "confirmee", variant_check: "ok" })],
  }],
});
const pool = [phone("en_stock")];
const verified = podiumChoices({ ...a, verifiedOnly: true }, pool, TODAY);
const dated: Choice[] = [{ ...verified[0], kind: "date" }];

it("teste la destination même si le reste de la gamme est vide", () => {
  expect(verified).toHaveLength(1);
  expect(canShowVerifiedLink(a, dated, pool, TODAY)).toBe(true);
  expect(canShowVerifiedLink(a, dated, [phone("inconnu")], TODAY)).toBe(true);
});
it("aucun lien sur une sélection vide, mixte, récente ou déjà filtrée", () => {
  for (const choices of [[], verified, [...dated, ...verified]])
    expect(canShowVerifiedLink(a, choices, pool, TODAY)).toBe(false);
  expect(canShowVerifiedLink({ ...a, verifiedOnly: true }, dated, pool, TODAY)).toBe(false);
});
it("aucun lien sans prix conforme, sans élargir les contraintes", () => {
  expect(canShowVerifiedLink(a, dated, [], TODAY)).toBe(false);
  expect(canShowVerifiedLink(a, dated, [phone("rupture")], TODAY)).toBe(false);
  for (const change of [{ budget: 249 }, { minStorage: 256 }, { os: "ios" }, { conditions: ["occasion"] }, { esim: true }] as Partial<Answers>[])
    expect(canShowVerifiedLink({ ...a, ...change }, dated, pool, TODAY)).toBe(false);
});
it("le filtre conserve les réponses et leur ordre", () => {
  const full = parseAnswers({ budget: "850", etat: "neuf,reconditionne", os: "android", prio: "video,photo,autonomie",
    zoom: "1", ois: "1", annees: "3", stockage: "256", esim: "1", "5g": "1", taille: "grand", format: "1",
    usages: "travail,media", etanche: "1", sansfil: "1", doublesim: "1", gamme: "meilleur", sauf: "apple" })!;
  expect(full).toBeTruthy();
  const url = withPatch(full, { verifiedOnly: true });
  expect(parseAnswers(Object.fromEntries(new URLSearchParams(url)))).toEqual({ ...full, verifiedOnly: true });
});
