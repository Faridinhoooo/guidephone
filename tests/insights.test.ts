import { describe, expect, it } from "vitest";
import { alternatives, duelPairs, duelSlug, editorialDuelPeers, parseDuel, verdict, type AltCandidate } from "../src/lib/insights";
import { record, stats, type History } from "../src/lib/price-history";
import { securityDeadline } from "../src/lib/support";
import { support, TODAY } from "./fixtures";

const base = { measured: {}, reviews: {}, ram: 8, imported: false };

describe("verdict", () => {
  it("met en avant les atouts démontrés et ne dit jamais une chose et son contraire", () => {
    const v = verdict({
      ...base,
      specs: { chip_score: 80, chip_tier: 4, chip: "Puce X", refresh_hz: 120, width_mm: 70, weight_g: 170, ip: "IP68" },
      security: securityDeadline(support({ security_end: "2033-08-01", security_end_precision: "mois" }), TODAY),
    })!;
    expect(v.headline).toBe("Un haut de gamme qui mise sur un suivi logiciel long et un format compact.");
    expect(v.buyIf.join(" ")).toContain("rapide au quotidien");
    expect(v.avoidIf).toEqual([]);
  });

  it("« jeux exigeants » d'après l'indice jeux mesuré (GPU), pas d'après la gamme", () => {
    const sec = securityDeadline(null, TODAY);
    const tensor = verdict({ ...base, specs: { chip: "Tensor G5", chip_score: 67, chip_tier: 4, chip_gaming: 50, refresh_hz: 120 }, security: sec })!;
    expect(tensor.buyIf.join(" ")).not.toMatch(/jeux exigeants/);
    expect(tensor.buyIf.join(" ")).toMatch(/rapide au quotidien/);
    expect(tensor.avoidIf.join(" ")).toMatch(/partie graphique moyenne dans les tests publiés/);
    const elite = verdict({ ...base, specs: { chip: "Snapdragon 8 Elite", chip_score: 91, chip_tier: 5, chip_gaming: 92, refresh_hz: 144 }, security: sec })!;
    expect(elite.buyIf[0]).toBe("tu joues à des jeux exigeants : puce Snapdragon 8 Elite parmi les plus puissantes du marché, écran 144 Hz");
    // Puce de rang 5 en général mais GPU en retrait : pas de « jeux exigeants ».
    const cpuOnly = verdict({ ...base, specs: { chip: "Puce Y", chip_score: 86, chip_tier: 5, chip_gaming: 70 }, security: sec })!;
    expect(JSON.stringify(cpuOnly)).not.toMatch(/jeux exigeants/);
  });

  it("une donnée inconnue n'est ni un atout ni un défaut technique", () => {
    const v = verdict({ ...base, specs: { chip_score: 50, chip_tier: 3 }, security: securityDeadline(null, TODAY) })!;
    expect(v.buyIf).toEqual([]);
    expect(v.avoidIf).toEqual(["tu veux une durée de mises à jour garantie : le fabricant n'en publie aucune pour ce modèle"]);
  });

  it("signale l'importation et un suivi terminé", () => {
    const v = verdict({ ...base, imported: true, specs: {}, security: securityDeadline(support({ security_end: "2025-01-01", security_end_precision: "jour" }), TODAY) })!;
    expect(v.avoidIf[0]).toMatch(/correctifs de sécurité est terminée/);
    expect(v.avoidIf.join(" ")).toMatch(/modèle d'importation/);
  });

  it("la photo vient des tests, jamais des mégapixels", () => {
    const sec = securityDeadline(null, TODAY);
    const noTests = verdict({ ...base, specs: { cameras: "200 Mpx principal" }, security: sec });
    expect(JSON.stringify(noTests)).not.toMatch(/photo/);
    const tested = verdict({ ...base, specs: {}, security: sec, reviews: { photo: { verdict: "tres_bon", count: 3, sources: [] } } })!;
    expect(tested.buyIf[0]).toMatch(/jugée très bonne par 3 tests/);
  });
});

const phone = (id: string, price: number | null, chip: number, screen = 6.5, os: "ios" | "android" = "android", form = "classique", release_date: string | null = "2024-02-25"): AltCandidate =>
  ({ id, name: id, os, form_factor: form, release_date, price, specs: { chip_score: chip, screen_in: screen } });

describe("alternatives", () => {
  const target = phone("cible", 600, 70);
  it("propose moins cher, mieux et plus compact selon les seuils publiés", () => {
    const pool = [target, phone("eco", 480, 64), phone("eco-faible", 300, 40), phone("top", 780, 85), phone("trop-cher", 900, 95), phone("mini", 620, 68, 6.1)];
    const out = alternatives(target, pool);
    expect(out.map((a) => [a.kind, a.model.id])).toEqual([["moins_cher", "eco"], ["mieux", "top"], ["compact", "mini"]]);
    expect(out[0].reason).toBe("120 € de moins au plus bas relevé, puce de niveau proche.");
  });
  it("ne mélange ni les systèmes ni les pliants", () => {
    expect(alternatives(target, [target, phone("ios", 400, 90, 6.1, "ios"), phone("fold", 500, 80, 6.2, "android", "pliant")])).toEqual([]);
  });
  it("sans prix, aucun modèle de gamme ou d’année inconnues", () => {
    const t = phone("cible", null, 70);
    expect(alternatives(t, [t, phone("eco", 300, 66), phone("mini", 300, 66, 6.0)])).toEqual([]);
    const h = phone("honor-magic6-pro", null, 78, 6.8);
    expect(alternatives(h, [phone("xiaomi-14", null, 78, 6.36, "android", "classique", null)])).toEqual([]);
    expect(alternatives({...h, release_date: null}, [phone("xiaomi-14", null, 78, 6.36)])).toEqual([]);
    expect(alternatives({...h, form_factor: null}, [phone("xiaomi-14", null, 78, 6.36)])).toEqual([]);
    expect(alternatives({...h, os: null}, [phone("xiaomi-14", null, 78, 6.36)])).toEqual([]);
  });
  it("Magic6 Pro 2024 sans prix : Xiaomi18 Pro 2026 exclu, Xiaomi14/S24 proches possibles", () => {
    const h = phone("honor-magic6-pro", null, 78, 6.8);
    const x18 = phone("xiaomi-18-pro", 999, 99, 6.3, "android", "classique", "2026-10-01");
    const yearsOnly = phone("xiaomi-18-pro", null, 79, 6.3, "android", "classique", "2026-10-01");
    const x14 = phone("xiaomi-14", 500, 78, 6.36);
    const s24 = phone("samsung-galaxy-s24", null, 77, 6.2);
    const mid = phone("samsung-galaxy-a55", 400, 77, 6.4);
    expect(alternatives(h, [x18, yearsOnly, mid])).toEqual([]);
    expect(alternatives(h, [s24,mid,x18,x14]).map(a => [a.kind,a.model.id,a.basis])).toEqual([["compact","xiaomi-14","peer"]]);
    expect(alternatives(h, [x18, x14])[0].reason).toBe("Écran de 6,36″ au lieu de 6,8″, puce de niveau proche, même gamme de lancement (2024).");
    expect(alternatives(h,[s24])[0].model.id).toBe("samsung-galaxy-s24");
    expect(alternatives(h,[{...x14,price:null}])[0].model.id).toBe("xiaomi-14");
    expect(alternatives(h,[{...x14,launchTier:1}])).toEqual([]);
    expect(alternatives(h,[{...x14,release_date:"2025-03-01"}])).toHaveLength(1);
    expect(alternatives(h,[{...x14,release_date:"2023-12-01"}])).toHaveLength(1);
    expect(duelPairs([h,yearsOnly])).toEqual([]);
    expect(duelPairs([h,x14])).toEqual([["honor-magic6-pro","xiaomi-14"]]);
    // La suppression d'un lien automatique ne retire pas une adresse de duel existante.
    expect(parseDuel(duelSlug(h.id,x18.id))).toEqual([h.id,x18.id]);
  });
  it("indice de puce de niveau proche : écart absolu de dix points, même quand les prix sont connus", () => {
    const t = phone("cible", 600, 70, 6.8);
    const tooHigh = phone("mini-forte", 650, 81, 6.4);
    const tooLow = phone("mini-faible", 650, 59, 6.4);
    const edge = phone("mini-proche", 600, 80, 6.5);
    expect(alternatives(t,[tooHigh,tooLow]).some(a=>a.kind==="compact")).toBe(false);
    expect(alternatives(t,[edge]).find(a=>a.kind==="compact")?.reason).toContain("même montant");
    const unknownPrice = phone("honor-magic6-pro", null,70,6.8);
    expect(alternatives(unknownPrice,[phone("xiaomi-14", 600,81,6.4)])).toEqual([]);
  });
  it("clapet, pliable livre et classique restent séparés, même avec des prix connus", () => {
    const t = phone("samsung-galaxy-z-flip6",600,70,6.8,"android","clapet");
    const fold = phone("samsung-galaxy-z-fold6",400,80,6.1,"android","pliable");
    const classic = phone("xiaomi-14",400,80,6.1);
    const flip = phone("samsung-galaxy-z-flip5",400,70,6.5,"android","clapet");
    expect(alternatives(t,[fold,classic,flip]).map(a=>a.model.id)).toEqual([flip.id]);
    expect(alternatives({...t,price:null},[fold,classic,flip]).map(a=>a.model.id)).toEqual([flip.id]);
    expect(alternatives(target,[fold,flip])).toEqual([]);
  });
  it("une économie ne compare pas le neuf au reconditionné, et les frais inconnus restent signalés", () => {
    const t:AltCandidate={...target,priceOffer:{amount:600,kind:"total",condition:"neuf"}};
    const reco:AltCandidate={...phone("reco",400,70),priceOffer:{amount:400,kind:"total",condition:"reconditionne"}};
    const neuf:AltCandidate={...phone("neuf",480,70),priceOffer:{amount:480,kind:"hors_frais",condition:"neuf"}};
    expect(alternatives(t,[reco])).toEqual([]);
    expect(alternatives(t,[reco,neuf])[0].reason).toBe("120 € de moins sur les montants relevés (frais à vérifier), puce aussi puissante.");
  });

});

describe("duels", () => {
  it("une seule adresse par paire", () => {
    expect(duelSlug("b-phone", "a-phone")).toBe("a-phone-vs-b-phone");
    expect(parseDuel("a-phone-vs-b-phone")).toEqual(["a-phone", "b-phone"]);
    expect(parseDuel("a-vs-a")).toBeNull();
    expect(parseDuel("nimporte-quoi")).toBeNull();
    const pool = [phone("x", 600, 70), phone("y", 480, 64)];
    expect(duelPairs(pool)).toEqual([["x", "y"]]);
  });
  it("publie les deux duels éditoriaux exacts sans prix et relie les quatre fiches", () => {
    const redmi = phone("redmi-17-5g", null, 50);
    const note = phone("redmi-note-17-5g", null, 65);
    const iphone17 = phone("apple-iphone-17-pro", null, 85, 6.3, "ios");
    const iphone18 = phone("apple-iphone-18-pro", null, 90, 6.3, "ios");
    const pool = [redmi, note, iphone17, iphone18];
    expect(duelPairs(pool).map(([a,b]) => duelSlug(a,b))).toEqual([
      "redmi-17-5g-vs-redmi-note-17-5g",
      "apple-iphone-17-pro-vs-apple-iphone-18-pro"
    ]);
    for (const [a,b] of [[redmi,note],[note,redmi],[iphone17,iphone18],[iphone18,iphone17]]) {
      expect(editorialDuelPeers(a.id,pool).map(m => m.id)).toEqual([b.id]);
      expect(editorialDuelPeers(a.id,[b])).toEqual([]);
      expect(editorialDuelPeers(a.id,[a])).toEqual([]);
    }
    const homonym = {...phone("redmi-note-17-pro-5g",null,90),name:"redmi-note-17-5g"};
    expect(duelPairs([redmi,homonym])).toEqual([]);
    expect(editorialDuelPeers(redmi.id,[redmi,homonym])).toEqual([]);
    expect(editorialDuelPeers(homonym.id,[redmi,note,homonym])).toEqual([]);
  });
  it("ne duplique pas un duel éditorial déjà créé par les alternatives tarifaires", () => {
    const a=phone("redmi-17-5g",600,70), b=phone("redmi-note-17-5g",480,64);
    expect(alternatives(a,[a,b]).map(x => x.model.id)).toContain(b.id);
    expect(duelPairs([a,b])).toEqual([[a.id,b.id]]);
    expect(editorialDuelPeers(a.id,[a,b]).filter(peer => !alternatives(a,[a,b]).some(x => x.model.id === peer.id))).toEqual([]);
  });
});

describe("historique des prix", () => {
  it("ne stocke que les changements, garde le plus bas du jour et ignore les relevés anciens", () => {
    const h: History = {};
    expect(record(h, "c", "neuf", "2026-11-01", 500)).toBe(true);
    expect(record(h, "c", "neuf", "2026-11-02", 500)).toBe(true); // même prix : seule la date du dernier relevé avance
    expect(record(h, "c", "neuf", "2026-11-02", 520)).toBe(false); // plus cher le même jour : ignoré
    expect(record(h, "c", "neuf", "2026-10-30", 400)).toBe(false); // antérieur au dernier relevé
    record(h, "c", "neuf", "2026-11-10", 450);
    record(h, "c", "neuf", "2026-11-20", 480);
    expect(h.c.neuf).toEqual({ points: [["2026-11-01", 500], ["2026-11-10", 450], ["2026-11-20", 480]], last: "2026-11-20" });
    const st = stats(h.c.neuf!);
    expect(st).toMatchObject({ since: "2026-11-01", days: 19, current: 480, lowest: 450, lowestDate: "2026-11-10", atLowest: false, change: -20 });
  });
  it("un prix du jour revenu au niveau précédent fusionne les points", () => {
    const h: History = {};
    record(h, "c", "reconditionne", "2026-11-01", 300);
    record(h, "c", "reconditionne", "2026-11-02", 320);
    record(h, "c", "reconditionne", "2026-11-02", 300);
    expect(h.c.reconditionne!.points).toEqual([["2026-11-01", 300]]);
  });
});
