import {expect,it} from "vitest";
import {parseSimbye, withVariant, simbyeDestinationLinks, simbyeRetryAfter, splitSimbyeCatalog, parseSimbyeDetailed, type SimbyeVariant, type SimbyePlanKey} from "../src/lib/simbye";
import {publishable, type Plan, type Provider} from "../src/lib/esim";

const header="advertiser_id,advertiser_name,id,availability,price,link,aw_deep_link,product_detail";
const link="https://simbye.com/products/test";
const details=['Coverage countries (ISO):\'JP,KR\'',"Data:'unlimited, 2 GB/day at full speed then 1 Mbps'","Validity:'7 days'","Unlimited:'yes'"];
const row='107814,Simbye,test,in_stock,1.00 EUR,'+link+',https://www.awin1.com/cread.php?awinmid=107814&awinaffid=3184271&ued='+encodeURIComponent(link)+',"'+details.map(d=>'""eSIM:'+d+'""').join(',')+'"';
const read=(s:string)=>publishable([parseSimbye("\uFEFF"+header+"\r\n"+s,new Date(0).toISOString())],0);
it("conserve les pays, le débit réduit et une seule occurrence",()=>{
  const results=read(row+"\n"+row);
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({countries:["JP","KR"],dataGB:"unlimited",days:7,priceCents:100});
  expect(results[0].conditions).toContain("2 Go par jour à pleine vitesse, puis 1 Mbit/s");
});
it.each(["EUR","in_stock","107814","3184271","www.awin1.com","JP,KR","1 Mbps","7 days","simbye.com"])("écarte une ligne incohérente (%s)",key=>{
  expect(read(row.replace(key,"INVALID"))).toHaveLength(0);
});
const awin=(handle:string)=>"https://www.awin1.com/cread.php?awinmid=107814&awinaffid=3184271&ued="+encodeURIComponent("https://simbye.com/products/"+handle);
const selected=(url:string|null)=>url?new URL(url).searchParams.get("ued"):null;
const variant=(id:number,sku:string,title:string,price:number,available=true):SimbyeVariant=>({id,sku,title,price,available});

it("ouvre directement le forfait choisi, avec les paramètres d'affiliation inchangés",()=>{
  const url=awin("esim-algeria");
  const variants=[variant(111,"T1_DZ_1GB_7","Algeria 1GB 7Days",295),variant(222,"T1_DZ_50GB_30","Algeria 50GB 30Days",4495)];
  const plan:SimbyePlanKey={id:"esim-algeria-T1_DZ_50GB_30",dataGB:50,days:30,priceCents:4495};
  const link=withVariant(url,plan,variants)!;
  expect(selected(link)).toBe("https://simbye.com/products/esim-algeria?variant=222");
  expect(new URL(link).searchParams.get("awinmid")).toBe("107814");
  expect(new URL(link).searchParams.get("awinaffid")).toBe("3184271");
  expect(withVariant(url,{...plan,priceCents:4400},variants)).toBeNull();
  expect(withVariant(url,{...plan,days:7},variants)).toBeNull();
  expect(withVariant(url,{...plan,dataGB:99},variants)).toBeNull();
  expect(withVariant(url,{...plan,id:"autre-T1_DZ_50GB_30"},variants)).toBeNull();
  expect(withVariant(url,plan,[{...variants[1],available:false}])).toBeNull();
  expect(withVariant(url,plan,[])).toBeNull();
});

it("résout un SKU Awin différent sur le même produit, uniquement si les attributs fixes concordent",()=>{
  const url=awin("esim-middle-east");
  const variants=[variant(111,"T1_XM_1GB_7","Middle East 1GB 7Days",995),variant(222,"T1_XM_3GB_30","Middle East 3GB 30Days",2495),variant(333,"T1_XM_5GB_30","Middle East 5GB 30Days",3495)];
  const plan:SimbyePlanKey={id:"esim-middle-east-ME-13_3_30",dataGB:3,days:30,priceCents:2495};
  expect(selected(withVariant(url,plan,variants))).toBe("https://simbye.com/products/esim-middle-east?variant=222");
  // Prix du flux périmé, variante ambiguë, mauvais volume/durée : ne publie pas de page générique.
  expect(withVariant(url,{...plan,id:"esim-middle-east-ME-13_1_7",dataGB:1,days:7,priceCents:895},variants)).toBeNull();
  expect(withVariant(url,plan,[...variants,variant(444,"autre","Middle East 3GB 30Days",2495)])).toBeNull();
  expect(withVariant(url,plan,[variant(444,"autre","Middle East 1GB 30Days",2495)])).toBeNull();
  expect(withVariant(url,plan,[variant(444,"autre","Middle East 3GB 7Days",2495)])).toBeNull();
  expect(withVariant(url,{...plan,id:"esim-middle-east-T1_XM_1GB_7"},variants)).toBeNull();
});

it("ne déduit jamais un forfait illimité d'un SKU différent (débit réduit non confirmé)",()=>{
  const url=awin("esim-europe");
  const variants=[variant(111,"T1U_EU_7","Unlimited 7 Days",2495),variant(222,"T1U_EU_15","Unlimited 15 Days",4495)];
  const plan:SimbyePlanKey={id:"esim-europe-EU-30_2_Daily_7",dataGB:"unlimited",days:7,priceCents:2495};
  expect(withVariant(url,plan,variants)).toBeNull();
  expect(selected(withVariant(url,{...plan,id:"esim-europe-T1U_EU_7"},variants))).toBe("https://simbye.com/products/esim-europe?variant=111");
  expect(withVariant(url,{...plan,id:"esim-europe-T1U_EU_7",days:15},variants)).toBeNull();
});

it.each([[1,7],[3,15],[5,30],[10,30],[20,30],[30,5],[40,30],[50,180],[100,30],[200,30]])("vérifie %s Go, %s jours sans dépendre d'un pays particulier",(dataGB,days)=>{
  const handle="esim-test";
  const priceCents=4995;
  const plan:SimbyePlanKey={id:handle+"-SKU-"+dataGB+"-"+days,dataGB,days,priceCents};
  const variants=[variant(123,"SKU-1-30","1GB 30Days",priceCents),variant(456,"SKU-"+dataGB+"-"+days,dataGB+" GB · "+days+" Days",priceCents)];
  expect(selected(withVariant(awin(handle),plan,variants))).toContain("?variant=456");
});

it("écarte toute URL autre que le lien affilié Simbye validé",()=>{
  const plan:SimbyePlanKey={id:"esim-test-SKU",dataGB:3,days:30,priceCents:100};
  const variants=[variant(999,"SKU","3 GB 30 Days",100)];
  for(const url of ["https://example.test/",awin("esim-test").replace("3184271","1"),awin("esim-test").replace("simbye.com","example.com"),"invalid"]){
    expect(withVariant(url,plan,variants)).toBeNull();
  }
});
it("n'affiche pas Israël : retiré des couvertures, forfait écarté s'il ne couvre que ce pays",()=>{
  expect(read(row.replace("JP,KR","JP,IL"))[0].countries).toEqual(["JP"]);
  expect(read(row.replace("JP,KR","IL"))).toHaveLength(0);
});

const fallbackNow=Date.parse("2027-01-02T03:00:00Z");
const fallbackPlan:Plan={id:"esim-saudi-SKU",name:"Arabie saoudite",countries:["SA"],priceCents:1000,dataGB:3,days:30,url:awin("esim-saudi"),verified:true,checkedAt:new Date(fallbackNow-3600000).toISOString(),conditions:""};
const fallbackProvider=(plans:Plan[]):Provider=>({name:"Simbye",hosts:["www.awin1.com"],plans});
it("un lien produit local issu du flux reste générique et ne transporte aucun prix ni variante",()=>{
  const result=simbyeDestinationLinks(fallbackProvider([fallbackPlan,{...fallbackPlan,id:"different-SKU",priceCents:2000}]),fallbackNow);
  expect(result).toEqual({SA:{url:fallbackPlan.url,checkedAt:fallbackPlan.checkedAt}});
  expect(new URL(result.SA.url).searchParams.get("ued")).not.toContain("variant");
});
it("aucun lien arbitraire si deux produits de destination sont valides",()=>{
  expect(simbyeDestinationLinks(fallbackProvider([fallbackPlan,{...fallbackPlan,url:awin("esim-saudi-other")}]),fallbackNow)).toEqual({});
});
it.each([
  {...fallbackPlan,countries:["SA","MA"]},
  {...fallbackPlan,countries:["IL"]},
  {...fallbackPlan,verified:false},
  {...fallbackPlan,checkedAt:new Date(fallbackNow-72*3600000).toISOString()},
  {...fallbackPlan,checkedAt:new Date(fallbackNow+1).toISOString()},
  {...fallbackPlan,url:fallbackPlan.url.replace("3184271","1")},
  {...fallbackPlan,url:fallbackPlan.url.replace("www.awin1.com","example.test")},
  {...fallbackPlan,url:fallbackPlan.url+"%3Fvariant%3D123"},
  {...fallbackPlan,url:fallbackPlan.url+"&unexpected=1"},
])("écarte le lien non confirmé : $countries $checkedAt",plan=>{
  expect(simbyeDestinationLinks(fallbackProvider([plan]),fallbackNow)).toEqual({});
});
it("respecte un délai Retry-After exprimé en secondes ou en date",()=>{
  expect(simbyeRetryAfter("1800",fallbackNow)).toBe(fallbackNow+1800000);
  expect(simbyeRetryAfter(new Date(fallbackNow+7200000).toUTCString(),fallbackNow)).toBe(fallbackNow+7200000);
  expect(simbyeRetryAfter(null,fallbackNow)).toBe(fallbackNow);
  expect(simbyeRetryAfter("oops",fallbackNow)).toBe(fallbackNow);
});
it("distingue les prix officiels du flux et les liens exacts non inventés",()=>{
  const exactUrl=fallbackPlan.url+"%3Fvariant%3D123";
  const a=splitSimbyeCatalog(fallbackProvider([fallbackPlan,{...fallbackPlan,id:"exact",url:exactUrl}]),fallbackNow);
  expect(a.reported).toHaveLength(1);
  expect(a.reported[0]).toMatchObject({countries:["SA"],priceCents:1000,dataGB:3,days:30});
  expect(a.reported[0]).not.toHaveProperty("url");
  expect(a.exact[0].url).toBe(exactUrl);
  expect(splitSimbyeCatalog(fallbackProvider([{...fallbackPlan,checkedAt:new Date(fallbackNow-72*3600000).toISOString()}]),fallbackNow)).toEqual({exact:[],reported:[]});
});
it("un lien de variante réel mais associé à deux caractéristiques contradictoires n'est pas publié",()=>{
  const url=fallbackPlan.url+"%3Fvariant%3D123";
  expect(splitSimbyeCatalog(fallbackProvider([{...fallbackPlan,url},{...fallbackPlan,id:"other",url,dataGB:10}]),fallbackNow)).toEqual({exact:[],reported:[]});
});
it("CSV à champs multilignes : le diagnostic ne perd pas une ligne valable",()=>{
  const withLineBreak=row.replace("JP,KR","JP, KR").replace('""eSIM:Validity','\n""eSIM:Validity');
  const parsed=parseSimbyeDetailed(header+"\r\n"+withLineBreak,new Date(0).toISOString());
  expect(parsed.stats).toMatchObject({rows:1,accepted:1});
  expect(parsed.provider.plans[0].countries).toEqual(["JP","KR"]);
});