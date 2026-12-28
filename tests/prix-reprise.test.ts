// Étape 3 bis — reprise sûre : le relevé le plus frais d'une même fiche fait foi, l'historique reste intact,
// deux grades restent deux offres, rechargement idempotent. Données FICTIVES (example.test), base en mémoire.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { loadObservationsIntoDb } from "../scripts/prix/charger";
import { latestDated, type PriceObservation } from "../src/lib/dated-prices";

const T = new Date("2026-12-19T14:00:00Z");
function obs(p: Partial<PriceObservation> & { at: string; price: number }): PriceObservation {
  const { at, ...rest } = p;
  const base: PriceObservation = {
    id: "", modelId: "fictif-a", storageGb: 128, condition: "neuf", seller: "Boutique test", platform: null, url: "https://example.test/ref/1",
    country: "FR", currency: "EUR", price: 0, shipping: null, mandatoryFees: 0, stock: "en_stock", offerType: "comptant", conditions: null, validUntil: null,
    observedAt: at, importedAt: at, method: "manuel", sourceId: "src-ok", proof: "test", variantCheck: "ok",
  };
  const o = { ...base, ...rest };
  return { ...o, id: `csv:src-ok:${o.modelId}-${o.storageGb}:${o.condition}:${o.grade ?? ""}:boutique@${at}` };
}
function setup(list: PriceObservation[]) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pj-reprise-"));
  fs.mkdirSync(path.join(root, "data", "sources"), { recursive: true });
  fs.writeFileSync(path.join(root, "data", "sources", "releves-prix.json"), JSON.stringify({ observations: list }));
  fs.writeFileSync(path.join(root, "data", "sources", "sources-prix.json"), JSON.stringify({ sources: [{ id: "src-ok", reuse: "approuvee" }] }));
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE models (id TEXT PRIMARY KEY); INSERT INTO models VALUES ('fictif-a');
    CREATE TABLE configs (id TEXT PRIMARY KEY, model_id TEXT, storage_gb INTEGER);
    CREATE TABLE offers (id TEXT PRIMARY KEY, config_id TEXT, condition TEXT, seller TEXT, platform TEXT, price REAL, mandatory_fees REAL, shipping REAL,
      grade TEXT, url TEXT, available INTEGER, checked_at TEXT, source TEXT, is_test INTEGER, market TEXT, stock TEXT, capacity_status TEXT,
      first_seen_at TEXT, is_demo INTEGER, currency TEXT, price_conditions TEXT, variant_label TEXT, ram_gb INTEGER, variant_check TEXT);`);
  return { root, db };
}
const live = (db: DatabaseSync) => db.prepare("SELECT price, shipping, grade FROM offers WHERE available=1 ORDER BY price").all().map((r) => ({ ...r }));

describe("reprise : le relevé le plus frais fait foi", () => {
  it("frais lus plus tard : l'offre à livraison inconnue est retirée, les deux relevés restent dans l'historique", () => {
    const { root, db } = setup([obs({ at: "2026-12-19T09:38:00Z", price: 699 }), obs({ at: "2026-12-19T13:43:00Z", price: 699, shipping: 0 })]);
    const r = loadObservationsIntoDb(db, root, T);
    expect(r.superseded).toBe(1);
    expect(live(db)).toEqual([{ price: 699, shipping: 0, grade: null }]);
    expect((db.prepare("SELECT count(*) n FROM price_observations").get() as { n: number }).n).toBe(2);
  });
  it("rupture constatée plus tard : plus aucune offre disponible", () => {
    const { root, db } = setup([obs({ at: "2026-12-19T09:39:00Z", price: 649.99 }), obs({ at: "2026-12-19T13:43:00Z", price: 649.99, stock: "rupture" })]);
    loadObservationsIntoDb(db, root, T);
    expect(live(db)).toEqual([]);
  });
  it("un relevé plus ANCIEN chargé après coup ne remplace jamais le plus frais", () => {
    const { root, db } = setup([obs({ at: "2026-12-19T13:00:00Z", price: 500, shipping: 0 }), obs({ at: "2026-12-18T09:00:00Z", price: 450, shipping: 0 })]);
    loadObservationsIntoDb(db, root, T);
    expect(live(db)).toEqual([{ price: 500, shipping: 0, grade: null }]);
  });
  it("deux grades de reconditionné chez le même vendeur restent deux offres", () => {
    const { root, db } = setup([
      obs({ at: "2026-12-19T09:28:00Z", price: 279.98, shipping: 0, condition: "reconditionne", grade: "B" }),
      obs({ at: "2026-12-19T09:29:00Z", price: 329.98, shipping: 0, condition: "reconditionne", grade: "A" }),
    ]);
    loadObservationsIntoDb(db, root, T);
    expect(live(db).map((x) => x.grade)).toEqual(["B", "A"]);
  });
  it("rechargement idempotent : rien de plus à retirer au second passage", () => {
    const { root, db } = setup([obs({ at: "2026-12-19T09:38:00Z", price: 699 }), obs({ at: "2026-12-19T13:43:00Z", price: 699, shipping: 0 })]);
    loadObservationsIntoDb(db, root, T);
    const second = loadObservationsIntoDb(db, root, T);
    expect(second.superseded).toBe(0);
    expect(second.offers).toBe(0); // compteur exact : aucune offre recréée au second passage
    expect(live(db)).toHaveLength(1);
  });
});

import { campaignPlan, progressDate } from "../scripts/prix/campagne";

describe("plan de campagne (simulation, rien n'est programmé)", () => {
  const T0 = new Date("2026-12-19T14:00:00Z");
  const v = (status: string, observedAt: string | null, renew = "aucun") => ({ storage: 128, condition: "neuf", status, observedAt, renew });
  const models = [
    { id: "vieillit", status: "date", variants: [v("date", "2026-12-02T09:00:00Z", "prioritaire")] },
    { id: "frais", status: "actuel_frais", variants: [v("actuel_frais", "2026-12-19T09:00:00Z")] },
    { id: "rupture", status: "historique", variants: [v("historique", "2026-12-19T13:00:00Z")] },
    { id: "jamais", status: "inconnu", variants: [] },
    { id: "absent-recent", status: "inconnu", variants: [] },
    { id: "absent-ancien", status: "inconnu", variants: [] },
    { id: "panne", status: "inconnu", variants: [] },
    { id: "ok", status: "actuel", variants: [v("actuel", "2026-12-19T09:00:00Z")] },
  ];
  const done = { "absent-recent": "19-12-2026 · lot 02 · absent", "absent-ancien": "01-12-2026 · lot 00 · absent", panne: "19-12-2026 · échec temporaire : page indisponible" };

  it("ordre : échéances, frais, à revérifier, échecs temporaires, sans source, réexamens ; l'offre actuelle n'est pas reprise", () => {
    const p = campaignPlan(models, done, T0);
    expect(p.items.map((i) => `${i.id}:${i.motif}`)).toEqual(["vieillit:echeance", "frais:frais_a_confirmer", "rupture:a_reverifier", "panne:echec_temporaire", "jamais:sans_source", "absent-ancien:reexamen"]);
    expect(p.skipped.map((s) => s.id)).toEqual(["absent-recent"]);
    expect(p.items[0].detail).toContain("sort le 2027-01-01");
  });
  it("réexamen sans suppression manuelle : passé le délai, ou tout de suite avec --reexaminer", () => {
    expect(campaignPlan(models, done, new Date("2027-01-02T14:00:00Z")).skipped).toHaveLength(0);
    expect(campaignPlan(models, done, T0, { force: true }).items.some((i) => i.id === "absent-recent" && i.motif === "reexamen")).toBe(true);
    expect(Object.keys(done)).toHaveLength(3); // la progression n'est jamais modifiée par le plan
  });
  it("date de progression lue en tête d'entrée ; sans date, toujours à réexaminer", () => {
    expect(progressDate("19-12-2026 · lot 02")?.toISOString()).toBe("2026-12-19T00:00:00.000Z");
    expect(progressDate("absent")).toBeNull();
    expect(campaignPlan([{ id: "x", status: "inconnu", variants: [] }], { x: "absent" }, T0).items[0].motif).toBe("reexamen");
  });
});

import { doneFor, legacyAttempts } from "../scripts/prix/campagne";
describe("tentatives par source : une nouvelle enseigne n'est jamais bloquée", () => {
  const T1 = new Date("2026-12-19T15:00:00Z");
  const models = [{ id: "absent-partout", status: "inconnu", variants: [] }];
  const legacy = legacyAttempts({ "absent-partout": "19-12-2026 · lots 01-02 · absent" });
  it("chez Boulanger (déjà cherché) : non repris ; chez une nouvelle source : à traiter", () => {
    expect(campaignPlan(models, doneFor("manuel-boulanger", legacy), T1).skipped).toHaveLength(1);
    expect(campaignPlan(models, doneFor("nouvelle-enseigne", legacy), T1).items[0].motif).toBe("sans_source");
  });
  it("la tentative la plus récente d'une source fait foi ; l'historique reste entier", () => {
    const att = [...legacy, { campagne: "3C", source: "nouvelle-enseigne", modelId: "absent-partout", resultat: "echec_temporaire" as const, date: "2026-12-19T14:30:00Z" }];
    expect(campaignPlan(models, doneFor("nouvelle-enseigne", att), T1).items[0].motif).toBe("echec_temporaire");
    expect(att).toHaveLength(3);
  });
});

describe("livraison des relevés manuels directs", () => {
  const at = "2026-12-19T13:00:00Z";
  const policy = { seller: "Boutique test", freeFrom: 69, manualUrlPrefix: "https://example.test/ref/",
    quote: "livraison offerte dès 69 €", url: "https://example.test/aide", checked_at: "2026-12-19" };
  function writePolicy(root: string) {
    fs.writeFileSync(path.join(root, "data/sources/shipping-policies.json"), JSON.stringify({ "src-ok": policy }));
  }

  it("applique le seuil inclusif, conserve le relevé, retire le barème sans changer la date", () => {
    const raw = obs({ at, price: 69 });
    const { db, root } = setup([raw]);
    try {
      loadObservationsIntoDb(db, root, T);
      expect(live(db)[0].shipping).toBeNull();
      writePolicy(root);
      expect(loadObservationsIntoDb(db, root, T).offers).toBe(0);
      expect(live(db)[0].shipping).toBe(0);
      const data = () => JSON.parse(String(db.prepare("SELECT data FROM price_observations").get()?.data));
      expect(data().proof).toContain(policy.url);
      expect(data().observedAt).toBe(at);
      expect(JSON.parse(fs.readFileSync(path.join(root, "data/sources/releves-prix.json"), "utf8")).observations[0]).toEqual(raw);
      fs.unlinkSync(path.join(root, "data/sources/shipping-policies.json"));
      loadObservationsIntoDb(db, root, T);
      expect(live(db)[0].shipping).toBeNull();
      expect(data()).toEqual(raw);
    } finally { db.close(); fs.rmSync(root, { recursive: true }); }
  });

  it("ne complète ni une autre boutique, ni une autre date, ni une place de marché, ni un tarif explicite", () => {
    const cases: Partial<PriceObservation>[] = [{ price: 68.99 }, { platform: "tiers" }, { seller: "Autre" },
      { url: "https://example.test.invalid/ref/1" }, { url: "https://example.test/ref/../autre" },
      { observedAt: "2026-12-18T14:00:00Z" }, { mandatoryFees: null }, { shipping: 7.99 }, { method: "flux" }];
    for (const extra of cases) {
      const o = obs({ at, price: 200, ...extra });
      const { db, root } = setup([o]);
      try {
        writePolicy(root);
        loadObservationsIntoDb(db, root, T);
        expect(live(db)[0].shipping).toBe(o.shipping);
      } finally { db.close(); fs.rmSync(root, { recursive: true }); }
    }
  });

  it("retrait de l'approbation puis réactivation sans doublons", () => {
    const { db, root } = setup([obs({ at, price: 200 })]);
    try {
      writePolicy(root);
      for (const reuse of ["en_attente", "approuvee", "refusee", "approuvee"]) {
        fs.writeFileSync(path.join(root, "data/sources/sources-prix.json"), JSON.stringify({ sources: [{ id: "src-ok", reuse }] }));
        loadObservationsIntoDb(db, root, T);
        const count = reuse === "approuvee" ? 1 : 0;
        expect(live(db)).toHaveLength(count);
        expect(db.prepare("SELECT * FROM price_observations").all()).toHaveLength(count);
      }
    } finally { db.close(); fs.rmSync(root, { recursive: true }); }
  });
});

describe("fiche redirigée vers un rayon", () => {
  it("écarte la fiche en prix récent et daté, conserve les autres URL et accepte un contrôle ultérieur", () => {
    const old = obs({ at: "2026-12-19T10:00:00Z", price: 250, shipping: 0 });
    const other = obs({ at: "2026-12-19T10:30:00Z", price: 270, shipping: 0, url: "https://example.test/ref/2" });
    const { db, root } = setup([old, other]);
    try {
      const dir = path.join(root, "data/sources");
      fs.writeFileSync(path.join(dir, "liens-retires.json"), JSON.stringify([{ url: old.url, checkedAt: "2026-12-19T12:00:00Z" }]));
      loadObservationsIntoDb(db, root, new Date("2026-12-19T11:00:00Z"));
      expect(live(db)).toHaveLength(2);
      loadObservationsIntoDb(db, root, T);
      expect(live(db).map(o => o.price)).toEqual([270]);
      const row = db.prepare("SELECT data FROM price_observations WHERE id=?").get(old.id);
      expect(JSON.parse(String(row?.data)).variantCheck).toBe("incertaine");
      const fresh = obs({ at: "2026-12-19T13:00:00Z", price: 240, shipping: 0 });
      fs.writeFileSync(path.join(dir, "releves-prix.json"), JSON.stringify({ observations: [old, other, fresh] }));
      loadObservationsIntoDb(db, root, T);
      expect(live(db).map(o => o.price)).toEqual([240, 270]);
    } finally { db.close(); fs.rmSync(root, { recursive: true }); }
  });
});

describe("offres de place de marché", () => {
  it("remplace le vendeur principal sur une même fiche, sans masquer les liens propres à chaque boutique", () => {
    const first = obs({ at: "2026-12-19T10:00:00Z", price: 250, shipping: 0, seller: "Vendeur A", platform: "Place" });
    const other = obs({ at: "2026-12-19T10:30:00Z", price: 260, shipping: 0, seller: "Vendeur A", platform: "Place", url: "https://example.test/other" });
    const next = obs({ at: "2026-12-19T11:00:00Z", price: 270, shipping: null, seller: "Vendeur B", platform: "Place" });
    const { db, root } = setup([other, next, first]);
    try {
      loadObservationsIntoDb(db, root, T);
      expect(live(db).map(o => o.price)).toEqual([260, 270]);
      expect(loadObservationsIntoDb(db, root, T).offers).toBe(0);
      expect(db.prepare("SELECT seller,platform FROM offers WHERE price=270").get()?.seller).toBe("Vendeur B");
    } finally { db.close(); fs.rmSync(root, { recursive: true }); }
  });
});

describe("actualisation d'une offre manuelle stable", () => {
  const baseId = "manuel:fiche-stable";
  const oldAt = "2026-12-17T05:37:23.492Z", nextAt = "2026-12-19T13:00:00.000Z";
  const old = { ...obs({ at: oldAt, price: 254, shipping: 0, ramGb: 8, variantLabel: "Exact 128 Go noir" }), id: `${baseId}@${oldAt}` };
  const next = { ...old, id: `${baseId}@${nextAt}`, observedAt: nextAt, importedAt: nextAt, price: 239, shipping: null };
  function seed(list: PriceObservation[]) {
    const {db,root}=setup(list);
    db.prepare(`INSERT INTO configs(id,model_id,storage_gb) VALUES ('fictif-a-128','fictif-a',128)`).run();
    db.prepare(`INSERT INTO offers(id,config_id,condition,seller,platform,price,mandatory_fees,shipping,grade,url,available,checked_at,source,is_test,market,stock,capacity_status,first_seen_at,is_demo,currency,variant_label,ram_gb)
      VALUES(?,?,?,?,?,?,?,?,?,?,1,?,'manuel',0,'FR','en_stock','confirmee',?,0,'EUR',?,?)`).run(baseId,"fictif-a-128",old.condition,old.seller,old.platform??null,old.price,old.mandatoryFees,old.shipping,old.grade??null,old.url,oldAt,oldAt,old.variantLabel??null,old.ramGb??null);
    const raw = () => db.prepare("SELECT id,price,shipping,checked_at,available FROM offers ORDER BY id").all().map(row=>({...row}));
    const history=()=>db.prepare("SELECT count(*) n FROM price_observations").get()?.n;
    const close=()=>{db.close();fs.rmSync(root,{recursive:true});};
    return {db,root,raw,history,close};
  }
  it("renouvelle la fiche exacte sans changer ID, ancien prix/date, historique ni inventer les frais; rechargement idempotent",()=>{
    const t=seed([next,old]);try{
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({observations:2,offers:1,superseded:1});
      expect(t.raw()).toEqual([{id:baseId,price:254,shipping:0,checked_at:oldAt,available:0},{id:`releve:${next.id}`,price:239,shipping:null,checked_at:nextAt,available:1}]);
      expect(t.history()).toBe(2);
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:0,superseded:0});
      expect(t.history()).toBe(2);
      // Une importation manuelle remet l'ancienne ligne disponible : la reprise la masque à nouveau.
      t.db.prepare("UPDATE offers SET available=1 WHERE id=?").run(baseId);
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:0,superseded:1});
      expect(live(t.db)).toEqual([{price:239,shipping:null,grade:null}]);
    }finally{t.close()}
  });
  it("une rupture plus récente masque la base sans créer d'offre et conserve le relevé",()=>{
    const t=seed([old,{...next,stock:"rupture"}]);try{
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:0,superseded:1});
      expect(live(t.db)).toEqual([]);expect(t.history()).toBe(2);
    }finally{t.close()}
  });
  it("collision ID avec vendeur, état, capacité, RAM, grade, plateforme, URL ou libellé distincts: aucun remplacement",()=>{
    for(const delta of [{seller:"Autre"},{condition:"reconditionne" as const},{storageGb:256},{ramGb:12},{grade:"A"},{platform:"Place"},{url:"https://example.test/other"},{variantLabel:"Autre couleur"}]){
      const t=seed([old,{...next,...delta}]);try{
        expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:0,superseded:0});
        expect(live(t.db)).toEqual([{price:254,shipping:0,grade:null}]);expect(t.history()).toBe(2);
      }finally{t.close()}
    }
  });
  it("un autre ID légitime pour une autre variante reste indépendant (pas de contournement de collision)",()=>{
    const other={...next,id:`manuel:autre-fiche@${nextAt}`,storageGb:256,variantLabel:"Exact 256 Go noir",url:"https://example.test/other",price:269,shipping:0};
    const t=seed([old,next,other]);try{
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:2,superseded:1});
      expect(live(t.db)).toEqual([{price:239,shipping:null,grade:null},{price:269,shipping:0,grade:null}]);
    }finally{t.close()}
  });
  it("ne dédouble pas un relevé de même date, ignore un plus ancien et un futur; une observation incertaine ne remplace pas",()=>{
    const older="2026-12-16T13:00:00.000Z",future="2026-12-19T14:01:00.000Z";
    const t=seed([old,{...next,id:`${baseId}@${older}`,observedAt:older},{...next,id:`${baseId}@${future}`,observedAt:future},{...next,variantCheck:"incertaine"}]);try{
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:0,superseded:0});
      expect(live(t.db)).toEqual([{price:254,shipping:0,grade:null}]);expect(t.history()).toBe(4);
    }finally{t.close()}
  });
  it("ne retire pas le nouveau relevé valide quand un futur ou une collision variante arrive ensuite",()=>{
    const future="2026-12-19T14:01:00.000Z",later="2026-12-19T13:30:00.000Z";
    const t=seed([old,next,{...next,id:`${baseId}@${future}`,observedAt:future},{...next,id:`${baseId}@${later}`,observedAt:later,ramGb:12}]);try{
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:1,superseded:1});
      expect(live(t.db)).toEqual([{price:239,shipping:null,grade:null}]);
    }finally{t.close()}
  });
  it("le prix daté reprend le dernier constat complet après trois jours, jamais le prix précédent ni des frais inconnus",()=>{
    const t=seed([old,{...next,shipping:7}]);try{
      loadObservationsIntoDb(t.db,t.root,T);
      const history=()=>t.db.prepare("SELECT data FROM price_observations").all().map(row=>JSON.parse(String(row.data)) as PriceObservation);
      expect(latestDated(history(),T,new Set(["src-ok"]))).toBeNull();
      const expired=new Date("2026-12-23T14:00:00Z");
      expect(latestDated(history(),expired,new Set(["src-ok"]))).toMatchObject({amount:246,observedAt:nextAt});
      expect(latestDated(history().map(o=>o.id===next.id?{...o,shipping:null}:o),expired,new Set(["src-ok"]))).toBeNull();
    }finally{t.close()}
  });
  it("une offre native non manuelle reste produite par son flux et ne se dédouble pas",()=>{
    const t=seed([old,next]);try{
      t.db.prepare("UPDATE offers SET source='flux-test' WHERE id=?").run(baseId);
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:0,superseded:0});
      expect(live(t.db)).toEqual([{price:254,shipping:0,grade:null}]);
    }finally{t.close()}
  });
  it("une nouvelle base manuelle vérifiée plus tard retire sa projection antérieure sans doublon",()=>{
    const t=seed([old,next]);try{
      loadObservationsIntoDb(t.db,t.root,T);
      t.db.prepare("UPDATE offers SET price=230, checked_at=?, available=1 WHERE id=?").run("2026-12-19T13:30:00.000Z",baseId);
      expect(loadObservationsIntoDb(t.db,t.root,T)).toMatchObject({offers:0,superseded:1});
      expect(live(t.db)).toEqual([{price:230,shipping:0,grade:null}]);expect(t.history()).toBe(2);
    }finally{t.close()}
  });
});
