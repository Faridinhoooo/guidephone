/** Reconstruct the collectible baseline from committed JSON only, independently of collector SQLite.
 * No environment file, network, offer, eBay, adjustment or historic price is read.
 */
import fs from "node:fs";
import path from "node:path";
import { modelSlug } from "../../src/lib/text";
import type { KnownCatalog } from "./official-artifact";
export function independentOfficialCatalog(root:string):KnownCatalog {
 const read=(name:string)=>JSON.parse(fs.readFileSync(path.join(root,"data/sources",name),"utf8"));
 const excluded=new Set<string>((read("brand-policy.json").excluded as string[]).map(b=>b.toLowerCase()));
 const brands=new Map<string,string>((read("brands.json").brands as {id:string;name:string}[]).filter(b=>!excluded.has(b.id.toLowerCase())).map(b=>[b.id,b.name]));
 const models=new Set<string>(), configs=new Set<string>(), withCapacity=new Set<string>();
 const add=(brand:string,name:string,label:string)=>{if(brands.has(brand))models.add(modelSlug(name,label));};
 // Reconstruct independently from the same immutable identities, before explicit capacities.
 const proofs=read("catalog-proofs.json"), acquired=read("preuves-acquises.json").models;
 const denied=new Set<string>((proofs.rejected??[]).map((p:{id:string})=>p.id));
 for(const [product,brand,brandName] of [["iphone","apple","Apple"],["samsung-mobile","samsung","Samsung"],["pixel","google","Google"]]) {
  if(!brands.has(brand))continue;
  const releases=read(`releves-sources/endoflife-${product}.json`).data?.result?.releases;
  if(!Array.isArray(releases))throw new Error(`Inventaire versionné absent ou invalide : ${product}`);
  for(const r of releases as {label:string;releaseDate:string}[]) {
   if(!r.label||!r.releaseDate||r.releaseDate<"2023-01-01"||/\b(pad|tablet)\b/i.test(r.label))continue;
   if(product==="samsung-mobile"&&(/^Galaxy [MFC]\d/i.test(r.label)||/^W\d/i.test(r.label)))continue;
   const name=product==="iphone"?`iPhone ${r.label}`:product==="pixel"&&!/^Pixel/i.test(r.label)?`Pixel ${r.label}`:r.label;
   const id=modelSlug(brandName,name),manual=proofs.models[id];
   if(manual?.decision||denied.has(id))continue;
   const fr=manual?.france??acquired[id]?.france;
   if(typeof fr?.url!=="string"||!/^https:\/\//.test(fr.url))continue;
   models.add(id);
  }
 }
 const pilot=read("capacites-pilote-officiel.json");
 for(const r of (pilot.identites??[]) as {model_id:string;brand:string;name:string;release:string;source_url:string}[]) {
  if(!["apple","samsung","google"].includes(r.brand)||!brands.has(r.brand)||!/^https:\/\//.test(r.source_url)||!r.release||r.release<"2023-01-01"||/\b(pad|tablet)\b/i.test(r.name))continue;
  if(r.brand==="samsung"&&(/^Galaxy [MFC]\d/i.test(r.name)||/^W\d/i.test(r.name)))continue;
  if(modelSlug(brands.get(r.brand)!,r.name)===r.model_id&&!proofs.models[r.model_id]?.decision&&!denied.has(r.model_id))models.add(r.model_id);
 }
 const ed=read("editorial-models.json").brands as Record<string,[string,string,string,string][]>;
 for(const [brand,list] of Object.entries(ed)) for(const [name] of list) add(brand,brands.get(brand)??brand,name);
 for(const m of read("fr-inventory.json").models as {brand:string;brandName:string;name:string}[]) add(m.brand,m.brandName,m.name);
 for(const m of read("catalog-proofs.json").additions as {brand:string;brandName:string;name:string}[]) add(m.brand,m.brandName,m.name);
 const addCap=(id:string,gb:unknown)=>{if(models.has(id)&&typeof gb==="number"&&Number.isInteger(gb)&&gb>0){configs.add(id+"-"+gb);withCapacity.add(id);}};
 const specs=read("specs.json") as {fields:string[];models:Record<string,unknown[]>};
 const storage=specs.fields.indexOf("storage");if(storage<0)throw new Error("Capacités de référence absentes");
 for(const [id,values] of Object.entries(specs.models)) {
  const valuesGb=values[storage];if(Array.isArray(valuesGb))for(const gb of valuesGb)addCap(id,gb);
 }
 // Mirrors only the known-capacity fallback rule, not offer-derived additions.
 for(const c of [...read("capacites-verifiees.json").capacites,...pilot.capacites] as {model_id:string;stockage_go:number[]}[]) {
  if(!withCapacity.has(c.model_id))for(const gb of c.stockage_go)addCap(c.model_id,gb);
 }
 const lacking=new Set([...models].filter(id=>id.startsWith("samsung-")&&!withCapacity.has(id)));
 for(const v of read("icecat-variantes.json").variants as {model_id:string;storage_gb:number;mpn:string;region:string}[]) {
  if(lacking.has(v.model_id)&&/^(EUB|EEB)$/.test(v.region)&&/^SM-[A-Z0-9]+(?:EUB|EEB)$/.test(v.mpn)&&v.mpn.endsWith(v.region))addCap(v.model_id,v.storage_gb);
 }
 if(!models.size||!configs.size)throw new Error("Catalogue de référence vide");
 return {models,configs};
}
