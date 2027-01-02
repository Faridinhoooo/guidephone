import { afterEach, describe, expect, it, vi } from "vitest";
import { EventEmitter } from "node:events";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const mocks = vi.hoisted(() => ({ get: vi.fn(), cache: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("node:https", () => ({ get: mocks.get }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: () => Promise<unknown>, keys: string[], options: { revalidate: number }) => {
  mocks.cache(keys, options);
  let value: Promise<unknown> | undefined;
  return () => value ??= fn();
} }));
const feedUrl="https://ui.awin.com/productdata-darwin-download/publisher/3184271/deadbeef/1/feed/F4502.csv.gz";
// Fixture synthétique : aucun appel marchand, ni lien ouvert.
const product="https://simbye.com/products/esim-saudi-fixture";
const link="https://www.awin1.com/cread.php?awinmid=107814&awinaffid=3184271&ued="+encodeURIComponent(product);
const fields=["advertiser_id","advertiser_name","id","availability","price","link","aw_deep_link","product_detail"];
const details=["Coverage countries (ISO):'SA'","Data:'3 GB'","Validity:'30 days'","Unlimited:'no'"].map(d=>'""eSIM:'+d+'""').join(",");
const row=["107814","Simbye","esim-saudi-fixture-SKU","in_stock","10.00 EUR",product,link,'"'+details+'"'].join(",");
const csv=fields.join(",")+"\n"+row;
function awinResponse(status: number, body=csv) {
  mocks.get.mockImplementation((_url, _options, callback) => {
    const request=new EventEmitter();
    queueMicrotask(()=>{
      const response=Object.assign(new EventEmitter(),{statusCode:status,headers:{},resume:vi.fn(),destroy:vi.fn()});
      callback(response);
      if(status===200){response.emit("data",gzipSync(body));response.emit("end");}
    });
    return request;
  });
}
async function isolated() {
  vi.resetModules(); mocks.get.mockReset(); mocks.cache.mockReset();
  vi.stubEnv("AWIN_SIMBYE_FEED_URL",feedUrl);
  return import("../src/lib/simbye-server");
}
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});

describe("Catalogue Simbye : uniquement le flux officiel Awin France",()=>{
  it("restaure les pays et les vrais forfaits signalés par Awin sans aucun appel Shopify",async()=>{
    const {simbyeCatalog}=await isolated(); awinResponse(200);
    const fetchMock=vi.fn().mockRejectedValue(Error("aucune requête Shopify autorisée")); vi.stubGlobal("fetch",fetchMock);
    const a=await simbyeCatalog(), b=await simbyeCatalog();
    expect(a.providers.flatMap(p=>p.plans)).toEqual([]);
    expect(a.reportedPlans).toHaveLength(1);
    expect(a.reportedPlans[0]).toMatchObject({name:"Arabie saoudite",countries:["SA"],priceCents:1000,dataGB:3,days:30});
    expect(a.reportedPlans[0]).not.toHaveProperty("url");
    expect(a.destinationLinks.SA).toMatchObject({url:link});
    expect(Object.keys(a.destinationLinks.SA).sort()).toEqual(["checkedAt","url"]);
    expect(a.destinationLinks.SA.checkedAt).toBe(b.destinationLinks.SA.checkedAt);
    expect(mocks.get).toHaveBeenCalledTimes(1);expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.cache).toHaveBeenCalledWith(["simbye-fr-F4502-v5-awin-only"],{revalidate:43200});
  });
  it("429 Awin : pas de lien, pas de forfait signalé, pas de requête Shopify ni nouvel appel",async()=>{
    const {simbyeCatalog}=await isolated();awinResponse(429);
    const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
    expect(await simbyeCatalog()).toEqual({providers:[],reportedPlans:[],destinationLinks:{}});
    expect(await simbyeCatalog()).toEqual({providers:[],reportedPlans:[],destinationLinks:{}});
    expect(mocks.get).toHaveBeenCalledTimes(1);expect(fetchMock).not.toHaveBeenCalled();
  });
  it("si Awin fournit lui-même une variante exacte, ouvre exclusivement ce lien inchangé",async()=>{
    const {simbyeCatalog}=await isolated();
    const variant=product+"?variant=123";
    const exactLink=link.replace(encodeURIComponent(product),encodeURIComponent(variant));
    const exactCsv=csv.replace(product,variant).replace(link,exactLink);
    awinResponse(200,exactCsv);
    const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
    const a=await simbyeCatalog();
    expect(a.providers[0].plans).toHaveLength(1);
    expect(a.providers[0].plans[0].url).toBe(exactLink);
    expect(a.reportedPlans).toEqual([]);expect(a.destinationLinks).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("les prix Awin génériques sont séparés des boutons d'achat et le repli est explicitement sponsorisé",()=>{
    const finder=readFileSync(new URL("../src/app/esim/Finder.tsx",import.meta.url),"utf8");
    expect(finder).toContain("selected&&!offers.some(o=>o.countries.includes(selected.code))");
    const cards=finder.slice(finder.indexOf('{selected&&reportedResults.length>0'),finder.indexOf('{fallback&&selected&&<aside'));
    expect(cards).toContain("Prix indiqué par Awin avant remise");
    expect(cards).toContain("Variante et stock à confirmer");
    expect(cards).not.toContain('href=');expect(cards).not.toContain('simbyePrice');
    const card=finder.slice(finder.indexOf("{fallback&&selected&&<aside"),finder.indexOf("</aside>}",finder.indexOf("{fallback&&selected&&<aside")));
    expect(card).toContain('href={fallback.url}'); expect(card).toContain('rel="sponsored noopener noreferrer"');
    expect(card).toContain("pas un forfait précis");expect(card).toContain("ne pouvons pas confirmer les tarifs, le stock ou la variante");
    expect(card).toContain("fallback.checkedAt");expect(card).not.toContain("priceCents");expect(card).not.toContain("simbyePrice");
  });
});