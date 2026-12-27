import { describe, expect, it } from "vitest";
import { parseAnswers } from "../src/lib/answers";
import { podiumChoices, rangeEvidence, type Answers, type CandidateModel } from "../src/lib/engine";
import { priorityDisplay, priorityPressDetails } from "../src/components/priority-display";
import { catalogueFige, FIGE } from "./fixtures/classement/profils";
import type { Note } from "../src/lib/review";

const catalogue = catalogueFige();
const profiles = [
  ["photo-450", "budget=450&etat=neuf&prio=photo,autonomie,fluidite&stockage=128"],
  ["video-650", "budget=650&etat=neuf,reconditionne&prio=video,photo,autonomie&stockage=128"],
  ["clapet-550", "budget=550&etat=reconditionne&os=android&prio=fluidite,autonomie,photo&taille=pliable&format=1&stockage=128"],
  ["photo-800", "budget=800&etat=neuf&prio=photo,video,autonomie&stockage=128"],
  ["video-850", "budget=850&etat=neuf&prio=video,autonomie,fluidite"],
  ["ios-650", "budget=650&etat=reconditionne&os=ios&prio=video&stockage=128"],
  ["haut-2500", "budget=2500&etat=neuf&prio=video,photo,autonomie&gamme=haut"],
  ["haut-3000", "budget=3000&etat=neuf&prio=ecran,autonomie,fluidite&gamme=haut&taille=pliable&format=1"],
  ["prix-verifies", "budget=1000&etat=neuf,reconditionne&prio=photo&prix=verifies"],
  ["marques", "budget=1200&etat=neuf,reconditionne&prio=video&marques=apple,samsung&sauf=apple"],
  ["format", "budget=1200&etat=neuf,reconditionne&prio=photo&taille=compact&format=1"],
  ["exigences", "budget=2500&etat=neuf&prio=video&5g=1&esim=1&sansfil=1&etanche=1&doublesim=1"],
] as const;
const parse = (query: string): Answers => parseAnswers(Object.fromEntries(new URLSearchParams(query)))!;
const cents = (n: number) => Math.round(n * 100);
const fold = (m: CandidateModel) => ["pliable", "clapet"].includes(m.form_factor ?? "");
const note = (key: Note["key"]): Note => ({ key, label: key, value: 3, estimate: false });

describe("Cohérence indépendante des parcours : garde en lecture seule", () => {
  it.each(profiles)("%s : chaque choix respecte les contraintes, le prix et la provenance", (_id, query) => {
    const a = parse(query);
    const podium = podiumChoices(a, catalogue, FIGE);
    expect(podium.length).toBeLessThanOrEqual(3);
    expect(new Set(podium.map(c => c.model.id)).size).toBe(podium.length);
    for (const c of podium) {
      const o = c.offer;
      const label = `${_id} / ${c.model.id} / ${c.config.id} / ${o.id}`;
      expect(a.conditions, label).toContain(o.condition);
      expect(c.config.storage_gb, label).toBeGreaterThanOrEqual(a.minStorage ?? 0);
      if (a.os !== "any") expect(c.model.os, label).toBe(a.os);
      if (a.includeBrands?.length) expect(a.includeBrands, label).toContain(c.model.brand_id);
      expect(a.excludeBrands ?? [], label).not.toContain(c.model.brand_id);
      expect(fold(c.model), label).toBe(a.size === "pliable");
      if (a.sizeStrict && a.size === "compact") expect(Math.round(Number(c.model.specs.screen_in) * 100), label).toBeLessThanOrEqual(630);
      if (a.range === "haut") expect(rangeEvidence(c.model, FIGE).level, label).toBe("haut");
      if (a.need5g) expect(c.model.net5g, label).toBe("oui");
      if (a.esim) expect(c.model.specs.esim, label).toBe(true);
      if (a.needWireless) expect(c.model.specs.wireless, label).toBe(true);
      if (a.needDualSim) expect(c.model.specs.dual_sim, label).toBe(true);
      if (a.needWater) expect(String(c.model.specs.ip), label).toMatch(/IP[0-9X][789]/i);
      expect(cents(c.shown), label).toBeLessThanOrEqual(cents(a.budget));
      expect(cents(c.shown), label).toBe(cents(o.price) + cents(o.shipping ?? 0) + cents(o.mandatory_fees ?? 0));
      if (a.verifiedOnly) expect(c.kind, label).toBe("verifie");
      const age = (FIGE.getTime() - Date.parse(o.checked_at)) / 864e5;
      if (c.kind === "date") {
        expect(o.available, label).toBe(false);
        expect(age, label).toBeGreaterThan(3);
        expect(age, label).toBeLessThanOrEqual(30);
        expect(c.dated?.configId, label).toBe(c.config.id);
        expect(c.dated?.condition, label).toBe(o.condition);
      } else {
        expect(c.config.offers.some(x => x.id === o.id), label).toBe(true);
        expect(o.available, label).toBe(true);
        expect(o.stock, label).not.toBe("rupture");
        expect(o.variant_check, label).not.toBe("ecart");
        expect(o.price_conditions, label).toBeFalsy();
        expect(o.currency ?? "EUR", label).toBe("EUR");
        expect(age, label).toBeGreaterThanOrEqual(-1);
        expect(age, label).toBeLessThanOrEqual(3);
        if (c.kind === "frais") expect(c.total, label).toBeNull();
        else {
          expect(o.shipping, label).not.toBeNull();
          expect(o.mandatory_fees, label).not.toBeNull();
          expect(c.total, label).toBe(c.shown);
        }
      }
    }
  });
  it("le témoin contient des choix réels rejoués, sans mutation du catalogue", () => {
    const before = JSON.stringify(catalogue);
    const count = profiles.reduce((sum, [, q]) => sum + podiumChoices(parse(q), catalogue, FIGE).length, 0);
    expect(count).toBeGreaterThan(0);
    expect(JSON.stringify(catalogue)).toBe(before);
  });
  it("aucune note arbitraire /10 en photo, vidéo, autonomie sur les modèles figés ; les preuves presse restent accessibles", () => {
    const a = parse(profiles[0][1]);
    const notes = [note("photo"), note("video"), note("autonomie")];
    for (const m of catalogue) {
      for (const n of notes) {
        const d = priorityDisplay(n, m, a);
        expect(d.kind, `${m.id}: ${n.key}`).not.toBe("index");
        if (d.kind === "fact") expect(d.text).not.toMatch(/\/\s*10\b/);
      }
      for (const detail of priorityPressDetails(notes, m, a)) {
        const review = m.reviews?.[detail.aspect];
        expect(detail.sources, `${m.id}: ${detail.aspect}`).toEqual(review?.sources);
      }
    }
  });
});
