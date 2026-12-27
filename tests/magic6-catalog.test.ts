import { describe, expect, it } from "vitest";
import { openDb } from "../src/lib/db";
import { readOngoingPatches } from "../src/lib/ongoing-patches";
import { evaluateEligibility, decideEligibility, type EligibilityInput } from "../scripts/eligibility";
import { publishedModelSql, catalogPolicy } from "../src/lib/catalog-policy";
import { honorInventory, parseHonorSpecs, readHonorCache } from "../scripts/honor";
import { readCorrections, applyCorrections } from "../scripts/corrections";
import { cameraLayout } from "../src/lib/camera-layout";
import { approvedReview } from "../src/lib/approvedReviews";
import { phoneShape } from "../src/lib/phone-shape";
import { phoneStudio } from "../src/lib/phone-studio";
import { readFileSync } from "node:fs";

const id="honor-magic6-pro";
const today="2026-12-27";
const source="https://www.honor.com/fr/phones/honor-magic6-pro/spec/";
const date=new Date(today);
const base: EligibilityInput={net5g:"oui",france:{kind:"contrôle ANFR",url:"https://data.anfr.fr/",date:"2024-03-20"},support:null,minimumB:null,eprelBound:null};

describe("Magic6 Pro, réintégration de la variante exacte France",()=>{
  it("reprend la preuve trimestrielle France et expire sans inventer une échéance de support",()=>{
    const patch=readOngoingPatches().get(id)!;
    expect(patch).toMatchObject({maker:"HONOR",date:today,listRead:true,url:"https://www.honor.com/fr/support/bulletin/",maxAgeDays:120});
    expect(patch.label).toContain("trimestriels");
    expect(decideEligibility(base,today,false).decision).toBe("en attente de vérification");
    expect(decideEligibility({...base,patch},today,false)).toMatchObject({decision:"éligible",end:null,monthsLeft:null,until:"2027-04-26"});
    expect(decideEligibility({...base,patch},"2027-04-27",false).decision).toBe("en attente de vérification");
    expect(decideEligibility({...base,patch,france:null},today,false).decision).toBe("indéterminé");
    expect(decideEligibility({...base,patch,support:{end:"2027-01-01",kind:"fin confirmée",source:"s",url:"https://s",confirmed:true}},today,false).decision).toBe("exclu");
  });
  it("cache FR, garde-fous de données, première apparition publique et aucun prix",()=>{
    expect(honorInventory().models.filter(m=>m.slug===id)).toHaveLength(1);
    const page=readHonorCache()[id];expect(page.url).toBe(source);
    const parsed=parseHonorSpecs(page.pairs,"HONOR Magic6 Pro");
    expect(parsed.configs).toEqual([{ram:12,storage:512}]);
    const db=openDb(":memory:");
    db.exec(`INSERT INTO brands (id,name) VALUES ('honor','HONOR'); INSERT INTO models (id,brand_id,name,release_scope,fr_status,fr_source,created_at,updated_at,is_test) VALUES ('${id}','honor','HONOR Magic6 Pro','fr','confirme','Prélèvement ANFR https://data.anfr.fr/','x','x',0),('honor-magic5-pro','honor','HONOR Magic5 Pro','fr','confirme','Prélèvement ANFR https://data.anfr.fr/','x','x',0); INSERT INTO catalog_audit (model_id,decision,public,net5g,updated_at) VALUES ('${id}','publiée',1,'oui','x'),('honor-magic5-pro','publiée',1,'oui','x');`);
    const put=db.prepare("INSERT INTO specs(model_id,key,value,kind,source_name,source_url,checked_at,level) VALUES (?,?,?,'annonce','HONOR France',?,?,'officiel')");
    for(const [key,value] of Object.entries(parsed.specs))put.run(id,key,JSON.stringify(value),source,today);
    for(const c of parsed.configs)db.prepare("INSERT INTO configs(id,model_id,storage_gb,ram_gb) VALUES(?,?,?,?)").run(`${id}-${c.storage}`,id,c.storage,c.ram);
    const read=()=>Object.fromEntries((db.prepare("SELECT key,value FROM specs WHERE model_id=?").all(id) as {key:string,value:string}[]).map(r=>[r.key,JSON.parse(r.value)]));
    expect(read()).toMatchObject({charge_w:100,cameras:"50 Mpx principal, 50 Mpx principal, 180 Mpx téléobjectif",video:"3840 × 2160 pixels"});
    const corrections=readCorrections().filter(c=>c.model_id===id);
    applyCorrections(db,corrections);
    expect(read()).toMatchObject({charge_w:80,wireless_w:66,cameras:"50 Mpx principal, 50 Mpx ultra grand-angle, 180 Mpx téléobjectif",optical_zoom:2.5,video:"4K à 60 i/s",refresh_hz:120,os_initial:"Android 14",battery_mah:5600});
    const patches=readOngoingPatches();const before=new Map(patches);before.delete(id);
    const visible=()=>db.prepare(`SELECT m.id FROM models m WHERE ${publishedModelSql(catalogPolicy(),date)} ORDER BY m.id`).all();
    evaluateEligibility(db,today,[],before);expect(visible()).toEqual([]);
    evaluateEligibility(db,today,[],patches);expect(visible()).toEqual([{id}]);
    expect(db.prepare("SELECT count(*) n FROM offers").get()).toEqual({n:0});
    db.close();
  });
  it("avis sourcé et maquette indicative avec pilule centrale, trois optiques, sans image externe",()=>{
    const l=cameraLayout(id);expect(l).toMatchObject({front:"pill",rings:3,verified:"https://www.honor.com/fr/phones/honor-magic6-pro/"});
    const d=phoneStudio(phoneShape(id,l),3,"classique");expect(d.optics).toHaveLength(3);
    expect(approvedReview(id)?.sources.map(s=>s.name)).toEqual(["Frandroid","Les Numériques","DXOMARK"]);
    for(const p of [`public/illustrations/studio/${id}.webp`,`public/illustrations/studio/detail/${id}.webp`])expect(readFileSync(p).toString("ascii",8,12)).toBe("WEBP");
  });
});
