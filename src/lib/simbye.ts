import { destinations, hiddenDestinations, publishable, type Plan, type Provider, type Offer } from "./esim";

// CSV Awin Google. Les champs product_detail contiennent eux-mêmes des virgules et guillemets.
function fields(line:string){
  const values:string[]=[];
  let field="", quoted=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='"'){
      if(quoted && line[i+1]==='"'){field+='"';i++;}
      else quoted=!quoted;
    }else if(c==="," && !quoted){values.push(field);field="";}
    else field+=c;
  }
  return quoted?[]:[...values,field];
}

// Un champ CSV peut contenir des retours à la ligne entre guillemets.
function records(csv: string): string[] {
  const rows: string[] = [];
  let quoted = false, start = 0;
  for (let i=0; i<csv.length; i++) {
    if (csv[i] === '"') {
      if (quoted && csv[i+1] === '"') i++;
      else quoted = !quoted;
    } else if (csv[i] === "\n" && !quoted) {
      rows.push(csv.slice(start,i).replace(/\r$/, ""));
      start=i+1;
    }
  }
  if (!quoted && start<csv.length) rows.push(csv.slice(start));
  return rows;
}

export function parseSimbye(csv: string, checkedAt: string): Provider {
  return parseSimbyeDetailed(csv,checkedAt).provider;
}

/** Compteurs de diagnostic uniquement : aucun contenu du flux ni URL secrète dans les logs. */
export function parseSimbyeDetailed(csv: string, checkedAt: string) {
  const provider:Provider={name:"Simbye",hosts:["www.awin1.com"],plans:[]};
  const [header="",...lines]=records(csv.trim());
  const keys=fields(header);
  const ids=new Set<string>();
  const stats={rows:lines.length,format:0,merchant:0,priceOrLink:0,description:0,accepted:0};
  for(const line of lines){
    const row=fields(line);
    if(row.length!==keys.length){stats.format++;continue;}
    const get=(key:string)=>row[keys.indexOf(key)]??"";
    const id=get("id");
    if(get("advertiser_id")!=="107814"||get("advertiser_name")!=="Simbye"||get("availability")!=="in_stock"||
       !/^[\w-]+$/.test(id)||ids.has(id)||get("expiration_date")||get("sale_price")){stats.merchant++;continue;}
    const price=/^(\d+)\.(\d{2}) EUR$/.exec(get("price"));
    const link=get("link");
    if(!price||!simbyeProductUrl(link)){stats.priceOrLink++;continue;}
    const url=new URL("https://www.awin1.com/cread.php");
    url.searchParams.set("awinmid","107814");
    url.searchParams.set("awinaffid","3184271");
    url.searchParams.set("ued",link);
    if(url.href!==get("aw_deep_link")){stats.priceOrLink++;continue;}
    const detail=new Map(Array.from(get("product_detail").matchAll(/"eSIM:([^:]+):'([^']*)'"/g),m=>[m[1],m[2]]));
    const days=/^(\d+) days?$/.exec(detail.get("Validity")??"");
    const countries=(detail.get("Coverage countries (ISO)")??"").split(",").map(c=>c.trim()).filter(c=>!hiddenDestinations.has(c));
    const data=detail.get("Data")??"";
    const fixed=/^(\d+) GB$/.exec(data);
    const unlimited=/^unlimited, (\d+) GB(\/day)? at full speed then (\d+) (Mbps|kbps)$/.exec(data);
    if(!days||(!fixed&&!unlimited)||!countries.length||detail.get("Unlimited")!==(fixed?"no":"yes")||
       !countries.every(c=>destinations.some(d=>d.code===c))){stats.description++;continue;}
    const name=countries.length===1?destinations.find(d=>d.code===countries[0])!.name:"Multi-pays · "+countries.length+" destinations";
    const network=detail.get("Network");
    const phone=detail.get("Phone number");
    const conditions=[
      unlimited?unlimited[1]+" Go"+(unlimited[2]?" par jour":" au total")+" à pleine vitesse, puis "+unlimited[3]+(unlimited[4]==="Mbps"?" Mbit/s":" kbit/s")+".":"",
      network==="5G"||network==="4G"?network:"",
      detail.get("Hotspot / tethering")==="yes"?"Partage de connexion":"",
      phone==="no"?"Sans numéro":phone&&/^\+\d+$/.test(phone)?"Numéro "+phone+" inclus":""
    ].filter(Boolean).join(" · ");
    provider.plans.push({id,name,countries,days:Number(days[1]),dataGB:fixed?Number(fixed[1]):"unlimited",
      priceCents:Number(price[1])*100+Number(price[2]),url:url.href,verified:true,checkedAt,conditions});
    ids.add(id);stats.accepted++;
  }
  return {provider,stats};
}

export interface SimbyeVariant { id:number; sku:string; price:number; title:string; available:boolean }
export type SimbyePlanKey = Pick<Plan, "id" | "priceCents" | "dataGB" | "days">;

/** Le libellé de la variante doit confirmer le volume et la validité, jamais le prix seul. */
function matchesPlan(v:SimbyeVariant,plan:SimbyePlanKey):boolean{
  if(!Number.isSafeInteger(v.id)||v.id<=0||v.available!==true||v.price!==plan.priceCents||typeof v.title!=="string")return false;
  const title=v.title.trim();
  if(plan.dataGB==="unlimited"){
    const m=/^Unlimited\s+(\d+)\s*Days?$/i.exec(title);
    return !!m&&Number(m[1])===plan.days;
  }
  const m=/(?:^|\s)(\d+)\s*GB\s+(?:·\s*)?(\d+)\s*Days?$/i.exec(title);
  return !!m&&Number(m[1])===plan.dataGB&&Number(m[2])===plan.days;
}

/**
 * Ouvre la variante exacte du produit Simbye, en conservant le lien affilié Awin.
 * Les références Awin et Shopify diffèrent parfois (notamment les forfaits régionaux).
 * Sans SKU identique, n'accepte qu'une variante fixe unique de ce même produit,
 * avec volume, durée, prix et disponibilité concordants. Un forfait illimité
 * comporte aussi des conditions de débit : sans SKU identique, on ne le déduit pas.
 * Aucun lien générique ni forfait par défaut si la variante ne peut être confirmée.
 */
export function withVariant(url:string,plan:SimbyePlanKey,variants:SimbyeVariant[]):string|null{
  let awin:URL;
  try{awin=new URL(url)}catch{return null}
  if(awin.origin!=="https://www.awin1.com"||awin.pathname!=="/cread.php"||
     awin.searchParams.get("awinmid")!=="107814"||awin.searchParams.get("awinaffid")!=="3184271")return null;
  const ued=awin.searchParams.get("ued")??"";
  const handle=/^https:\/\/simbye\.com\/products\/([a-z0-9-]+)$/.exec(ued)?.[1];
  if(!handle||!plan.id.startsWith(handle+"-"))return null;
  const sku=plan.id.slice(handle.length+1);
  const exact=variants.filter(v=>v.sku===sku);
  // Un SKU connu mais incohérent ne doit jamais être remplacé par un autre.
  const candidates=exact.length?exact:plan.dataGB==="unlimited"?[]:variants.filter(v=>matchesPlan(v,plan));
  if(candidates.length!==1||!matchesPlan(candidates[0],plan))return null;
  awin.searchParams.set("ued",ued+"?variant="+candidates[0].id);
  return awin.href;
}

/** Accepte seulement l’adresse produit exacte fournie par Awin. Une variante explicite est
 * reconnue si le flux la fournit lui-même (jamais construite à partir d’un SKU). */
function simbyeProductUrl(raw: string): {handle: string; variant: string | null} | null {
  const match = /^https:\/\/simbye\.com\/products\/([a-z0-9-]+)(?:\?variant=([1-9]\d*))?$/.exec(raw);
  return match ? {handle: match[1], variant: match[2] ?? null} : null;
}
function simbyeAwinProduct(raw: string): {handle: string; variant: string | null} | null {
  try {
    const url = new URL(raw);
    if (url.origin !== "https://www.awin1.com" || url.pathname !== "/cread.php" || url.hash ||
        url.username || url.password || url.searchParams.size !== 3 ||
        url.searchParams.get("awinmid") !== "107814" || url.searchParams.get("awinaffid") !== "3184271") return null;
    return simbyeProductUrl(url.searchParams.get("ued") ?? "");
  } catch { return null; }
}

export type SimbyeReportedPlan = Pick<Offer,"id"|"name"|"countries"|"priceCents"|"dataGB"|"days"|"checkedAt"|"conditions"|"provider">;

/** Le flux officiel décrit les forfaits, même lorsque son lien n'identifie pas la variante.
 * Les liens exacts seuls entrent dans le comparateur avec bouton d'achat. L'autre liste
 * transporte les données réelles du flux, sans URL d'offre ni promesse de stock actuel. */
export function splitSimbyeCatalog(provider: Provider, now: number): {exact: Plan[]; reported: SimbyeReportedPlan[]} {
  if (provider.name !== "Simbye") return {exact: [], reported: []};
  const exact = new Map<string, Plan[]>();
  const reported: SimbyeReportedPlan[] = [];
  for (const offer of publishable([provider], now)) {
    const product = simbyeAwinProduct(offer.url);
    if (!product || offer.countries.some(c=>hiddenDestinations.has(c))) continue;
    if (product.variant) {
      const plans = exact.get(offer.url) ?? [];
      plans.push(offer);
      exact.set(offer.url, plans);
    } else {
      const {id,name,countries,priceCents,dataGB,days,checkedAt,conditions,provider} = offer;
      reported.push({id,name,countries,priceCents,dataGB,days,checkedAt,conditions,provider});
    }
  }
  // Deux plans différents pour un même identifiant de variante : aucune certitude.
  const signature = (p: Plan) => JSON.stringify([p.countries.slice().sort(),p.priceCents,p.dataGB,p.days,p.conditions]);
  return {exact: [...exact.values()].flatMap(plans=>new Set(plans.map(signature)).size===1?[plans[0]]:[]), reported};
}
export function simbyeHandle(url:string):string|null{
  try{return /^https:\/\/simbye\.com\/products\/([a-z0-9-]+)$/.exec(new URL(url).searchParams.get("ued")??"")?.[1]??null}
  catch{return null}
}

export type SimbyeDestinationLink = { url: string; checkedAt: string };

/** Le lien générique provient uniquement d’une fiche locale du flux Awin vérifié.
 * Ce lien ne valide ni une variante Shopify, ni un prix, ni le stock actuel.
 * Plusieurs produits distincts pour le même pays : aucune sélection arbitraire.
 */
export function simbyeDestinationLinks(provider: Provider, now: number): Record<string, SimbyeDestinationLink> {
  const candidates = new Map<string, Map<string, string>>();
  if (provider.name !== "Simbye") return {};
  for (const offer of publishable([provider], now)) {
    const country = offer.countries[0];
    if (hiddenDestinations.has(country) || !offer.countries.every(c => c === country)) continue;
    const product = simbyeAwinProduct(offer.url);
    if (!product || product.variant) continue;
    const links = candidates.get(country) ?? new Map<string, string>();
    const previous = links.get(offer.url);
    if (!previous || Date.parse(offer.checkedAt) > Date.parse(previous)) links.set(offer.url, offer.checkedAt);
    candidates.set(country, links);
  }
  return Object.fromEntries([...candidates].flatMap(([country, links]) => {
    if (links.size !== 1) return [];
    const [url, checkedAt] = [...links][0];
    return [[country, { url, checkedAt }]];
  }));
}

/** Respecte le délai explicite de la source, sans jamais forcer un nouvel appel. */
export function simbyeRetryAfter(value: string | null, now: number): number {
  if (!value) return now;
  const seconds = /^\d+$/.test(value) ? Number(value) : NaN;
  const until = Number.isFinite(seconds) ? now + seconds * 1000 : Date.parse(value);
  return Number.isFinite(until) && until > now ? until : now;
}