import { expect, it } from "vitest";
import { budgetBenefit, choiceCopy } from "../src/components/choice-copy";
import type { Answers, Choice } from "../src/lib/engine";
import { model, offer, TODAY } from "./fixtures";

const a: Answers = { budget: 400, conditions: ["neuf"], priorities: ["photo", "autonomie"], os: "any" };
function phone(id: string, total: number, score?: number): Choice {
  const o = offer({id, price: total, stock: "en_stock"});
  const config = {id, storage_gb: 128, ram_gb: 8, offers: [o]};
  return {model: model({id, configs: [config], measured: score ? { photo_dxomark: score } : {}}),
    offer: o, config, total, shown: total, kind: "verifie", why: "", roleReason: "selon notre grille"};
}

it("signale un manque de preuve, sans commentaire interne ni prix répété", () => {
  const c = phone("x", 350);
  c.kind = "date";
  c.coverage = {photo:"inconnu"};
  expect(choiceCopy(c,c,a,TODAY)).toBe("Les données manquent pour évaluer l'appareil photo.");
  expect(choiceCopy(c,c,{...a, priorities:["prix"]},TODAY)).toBeNull();
});
it("une mesure indirecte ne devient pas un essai du téléphone", () => {
  const c = phone("x",350);
  c.model.specs.photo_dxomark_jumeau = 150;
  expect(choiceCopy(c,c,a,TODAY)).toContain("modèle voisin");
});

it("distingue les essais spécialisés d’un score DXOMARK intégré", () => {
  const c = phone("Realme", 350);
  c.model.specs.ois = true;
  c.coverage = {photo:"fiche"};
  c.model.reviews = {photo:{verdict:"tres_bon",count:2,sources:[
    {source:"Labo Fnac",url:"https://leclaireur.fnac.com/test/616455-test-labo-du-realme-14-pro-un-milieu-de-gamme-qui-en-veut/",level:"tres_bon"},
    {source:"Connect",url:"https://www.connect.de/testbericht/realme-14-pro-test-3210155.html",level:"tres_bon"}
  ]}};
  const reason = choiceCopy(c,c,a,TODAY);
  expect(reason).toContain("Des essais spécialisés existent");
  expect(reason).toContain("aucun score DXOMARK en photo n’est intégré pour ce modèle");
  expect(reason).not.toMatch(/pas de mesure directe|manquons de tests/i);
  c.model.reviews = {};
  expect(choiceCopy(c,c,a,TODAY)).toContain("Aucun score DXOMARK en photo n’est intégré pour ce modèle.");
  expect(choiceCopy(c,c,a,TODAY)).not.toContain("Des essais spécialisés");
});
it("n’attribue pas un manque d’essais vidéo à l’absence de score", () => {
  const c = phone("x", 350);
  c.model.reviews = {video:{verdict:"correct",count:2,sources:[
    {source:"A",url:"https://a.example.test",level:"correct"},
    {source:"B",url:"https://b.example.test",level:"correct"}
  ]}};
  const video: Answers = {...a, priorities:["video","photo"]};
  expect(choiceCopy(c,c,video,TODAY)).toContain("Des essais spécialisés existent ; aucun score DXOMARK en vidéo");
  c.model.specs.video_dxomark_jumeau = 155;
  expect(choiceCopy(c,c,video,TODAY)).toContain("Le score DXOMARK en vidéo provient d’un modèle voisin");
  expect(choiceCopy(c,c,video,TODAY)).not.toContain("aucun score");
  c.model.measured.video_dxomark = 156;
  expect(choiceCopy(c,c,video,TODAY)).toContain("DXOMARK lui attribue 156 points en vidéo sur ce modèle.");
});
it("préserve le zoom optique demandé et la mesure photo exacte", () => {
  const c = phone("x", 350);
  c.model.specs.optical_zoom = 3;
  c.coverage = {photo:"fiche"};
  expect(choiceCopy(c,c,{...a,preferZoom:true},TODAY)).toBe("Avec son téléobjectif 3×, tu peux cadrer un sujet de loin.");
  const measured = phone("photo",350,150);
  expect(choiceCopy(measured,measured,a,TODAY)).toBe("DXOMARK lui attribue 150 points en photo sur ce modèle.");
});

it("compare le zoom et la charge annoncés sans déduire une meilleure autonomie", () => {
  const base = phone("Pixel", 360, 163), c = phone("POCO", 320);
  base.model.specs = {optical_zoom:5,charge_w:37};
  c.model.specs = {optical_zoom:2.5,charge_w:100};
  c.kind = base.kind = "date";
  const reason = choiceCopy(c,base,a,TODAY);
  expect(reason).toContain("100 W");
  expect(reason).toContain("2,5×");
  expect(reason).not.toMatch(/DXOMARK|grille|prix daté|moins cher|meilleure autonomie/i);
});
it("ne suggère un dépassement que sur un gain mesuré pertinent et disponible", () => {
  const x = phone("x",370,148), y = phone("y",440,155);
  expect(budgetBenefit(x,y,["photo"],a,TODAY)).toContain("155 points contre 148");
  expect(budgetBenefit(x,y,["photo"],{...a,priorities:["video"]},TODAY)).toBeNull();
  expect(budgetBenefit(x,phone("y",440,150),["photo"],a,TODAY)).toBeNull();
  for (const change of [{kind:"date"},{total:null},{offer:{...y.offer,stock:"inconnu"}},
    {offer:{...y.offer,stock:"rupture"}},{offer:{...y.offer,checked_at:"2025-01-01"}}] as Partial<Choice>[]) {
    expect(budgetBenefit(x,{...y,...change},["photo"],a,TODAY)).toBeNull();
    expect(budgetBenefit({...x,...change},y,["photo"],a,TODAY)).toBeNull();
  }
});
it("une fiche sans motif ne génère pas un verdict par défaut", () => {
  const x = phone("x",400);
  expect(choiceCopy(x,x,{...a,priorities:["prix"]},TODAY)).toBeNull();
});
it("une mesure d'un autre modèle ou une capacité en recul ne justifie pas le supplément", () => {
  const x = phone("x",370,148), y = phone("y",440);
  y.model.specs.photo_dxomark_jumeau = 170;
  expect(budgetBenefit(x,y,["photo"],a,TODAY)).toBeNull();
  const smaller = phone("z",440,165);
  smaller.config.storage_gb = 64;
  expect(budgetBenefit(x,smaller,["photo"],a,TODAY)).toBeNull();
});

it("ne compare les pistes datées que le même jour à état et capacité équivalents", () => {
  const x = phone("x",370), y = phone("y",320);
  x.kind = y.kind = "date";
  y.role = "piste";
  const dated = {observedAt:"2026-03-04"} as NonNullable<Choice["dated"]>;
  x.dated = y.dated = dated;
  const why = () => choiceCopy(y,x,a,TODAY);
  expect(why()).toContain("04/03/2026");
  y.dated = {...dated,observedAt:"2026-03-03"};
  expect(why()).not.toContain("inférieur");
  y.dated = dated;
  y.offer.condition = "reconditionne";
  expect(why()).not.toContain("inférieur");
  y.offer.condition = "neuf";
  y.config.storage_gb = 64;
  expect(why()).not.toContain("inférieur");
});
