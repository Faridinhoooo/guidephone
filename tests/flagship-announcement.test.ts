import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { openDb } from "../src/lib/db";
import { applyCorrections, readCorrections } from "../scripts/corrections";
import { approvedReview } from "../src/lib/approvedReviews";

describe("Duel HONOR Magic9 Pro Max avant lancement et fiche OPPO", () => {
  it("rectifie uniquement le faux module photo, avec garde exacte et source officielle", () => {
    const fix = readCorrections().find(c => c.model_id === "oppo-find-x10-pro-max" && c.key === "cameras")!;
    expect(fix.source_url).toContain("oppo.com/fr/");
    const d = openDb(":memory:");
    d.exec("INSERT INTO brands (id,name) VALUES ('oppo','OPPO'); INSERT INTO models (id,brand_id,name,release_scope,fr_status,created_at,updated_at) VALUES ('oppo-find-x10-pro-max','oppo','OPPO','fr','confirme','x','x')");
    const set = d.prepare("INSERT INTO specs (model_id,key,kind,value,source_name,level) VALUES ('oppo-find-x10-pro-max','cameras','annonce',?,'OPPO','officiel') ON CONFLICT(model_id,key,kind) DO UPDATE SET value=excluded.value");
    const get=()=>JSON.parse((d.prepare("SELECT value FROM specs WHERE model_id='oppo-find-x10-pro-max' AND key='cameras'").get() as {value:string}).value);
    const page = JSON.parse(readFileSync("data/sources/releves-pages/oppo.json","utf8")).pages["series-find-x/find-x10-pro-max"];
    expect(page.locale).toBe("France");
    expect(page.cph).toEqual(["CPH2913"]);
    expect(page.specs.cameras).toBe(fix.ancienne_valeur);
    set.run(JSON.stringify(page.specs.cameras));
    expect(applyCorrections(d,[fix]).applied).toEqual(["oppo-find-x10-pro-max cameras"]);
    expect(get()).toBe("200 Mpx principal, 200 Mpx ultra grand-angle, 200 Mpx téléobjectif");
    set.run(JSON.stringify("nouvelle source officielle"));
    expect(applyCorrections(d,[fix]).applied).toEqual([]);
    expect(get()).toBe("nouvelle source officielle");
  });
  it("ne verse aucune capacité ni configuration internationale dans l’import ou les corrections françaises", () => {
    const c=readCorrections().filter(c=>c.model_id==="honor-magic9-pro-max");
    expect(c.filter(c=>["battery_mah","storage","ram_gb","autonomy_h"].includes(c.key))).toEqual([]);
    const h=readFileSync("src/components/AnnouncedPhone.tsx","utf8");
    expect(h).toContain("14 janvier 2027 à 10 h");
    expect(h).toContain("Capacité française non confirmée");
    expect(h).toContain("ni un test indépendant ni une fiche technique France");
    expect(h).toContain("France non confirmée");
    expect(h).toContain("table-fixed");
    expect(h).not.toContain("7 030");
    expect(readFileSync("src/components/CompareView.tsx","utf8")).toContain("{announced ? <AnnouncedPhone");
    expect(readFileSync("src/app/telephone/[id]/page.tsx","utf8")).toContain("{announced && <AnnouncedPhone />}");
  });
  it("sépare le capteur multispectral des objectifs et les réserves vidéo du constat d'autonomie", () => {
    const r=approvedReview("oppo-find-x10-pro-max")!;
    expect(r.sections.find(s=>s.label==="Photo")?.text).toContain("multispectral de 3,2 Mpx");
    expect(r.sections.find(s=>s.label==="Capture vidéo")?.text).toContain("stabilisation électronique est désactivée");
    expect(r.sections.find(s=>s.label==="Autonomie")?.text).toContain("26 h 05 avec viSer");
  });
});
