"use client";

import { IconExternal } from "@/components/Icons";
import { CompactSelect } from "@/components/CompactSelect";
import { useState } from "react";
import { SIMBYE_CODE, simbyePrice, travelGB, searchCountries, filterOffers, groupDestinationOffers, dataQuickChoices, type Destination, type Offer } from "@/lib/esim";
import s from "./travel.module.css";
import type { SimbyeDestinationLink, SimbyeReportedPlan } from "@/lib/simbye";

import Globe from "./Globe";

function Flag({code}:{code:string}){
  return <span aria-hidden="true" className={s.flag} style={{backgroundImage:"url(/esim/"+code+".svg)"}}/>;
}

const price=new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"});
const date=new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeZone:"Europe/Paris"});
const feedDate=new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"});
const presets=["DZ","SA","JP","US","MA","TR","TH"];

export default function Finder({offers,countryList,initial="",children,destinationLinks={},reportedPlans=[]}:{offers:Offer[];countryList:readonly Destination[];initial?:string;children?:React.ReactNode;destinationLinks?:Record<string,SimbyeDestinationLink>;reportedPlans?:SimbyeReportedPlan[]}){
  const [query,setQuery]=useState(initial);
  const [daily,setDaily]=useState(0);
  const [trip,setTrip]=useState("7");
  const [expanded,setExpanded]=useState(false);
  const duration=Number(trip);
  const valid=Number.isInteger(duration)&&duration>=1&&duration<=90;
  const estimate=daily && valid ? travelGB(duration,daily) : 0;
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(0);
  const [budget,setBudget]=useState("");
  const [gb,setGB]=useState("");
  const [days,setDays]=useState("");
  const options=searchCountries(query.trim(),countryList);
  const selected=options.find(o=>o.name.toLowerCase()===query.trim().toLowerCase() || o.code===query.trim().toUpperCase()) ?? (query.trim() && options.length===1 ? options[0] : undefined);
  const incomplete=!!query.trim()&&!selected;
  const fallback=selected&&!offers.some(o=>o.countries.includes(selected.code))?destinationLinks[selected.code]:undefined;
  const criteria={country:selected?.code??"",maxEUR:Number(budget),minGB:estimate||Number(gb),minDays:estimate?duration:Number(days)};
  const allPlans=[...offers,...reportedPlans];
  const matches=filterOffers(offers,criteria);
  const reportedMatches=filterOffers(reportedPlans,criteria);
  const reportedGrouped=groupDestinationOffers(reportedMatches,selected?.code??"");
  const reportedOrdered=[...reportedGrouped.local,...reportedGrouped.multi];
  const reportedResults=estimate&&!expanded?reportedOrdered.slice(0,3):reportedOrdered;
  const reportedShown=groupDestinationOffers(reportedResults,selected?.code??"");
  const grouped=groupDestinationOffers(matches,selected?.code??"");
  const ordered=[...grouped.local,...grouped.multi];
  const results=estimate&&!expanded?ordered.slice(0,3):ordered;
  const shown=groupDestinationOffers(results,selected?.code??"");
  const dataChoices=estimate||incomplete?[]:dataQuickChoices(allPlans,{country:selected?.code??"",maxEUR:Number(budget),minDays:Number(days)});
  const pick=(name:string)=>{setExpanded(false);setQuery(name);setOpen(false);setActive(0)};
  const reset=()=>{setDaily(0);setTrip("7");pick("");setBudget("");setGB("");setDays("")};
  return <>
    <section className={s.hero}>
      <div><p className={s.kicker}>eSIM · Forfaits internationaux</p>
        <h1>{initial?<>eSIM<br/><span>{initial}</span></>:<>Reste connecté<br/><span>en voyage.</span></>}</h1>
        <p>Choisis ta destination et les données dont tu as besoin pour ton séjour.</p>
      </div>
      <Globe code={selected?.code}/>
    </section>

    <section aria-label="Recherche de forfaits" className={s.finder}>
      <div className={s.filters}>
        <div className={s.country} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
          <label htmlFor="esim-country">Destination</label>
          <div className={s.input}>
            {selected?<Flag code={selected.code}/>:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>}
            <input id="esim-country" type="text" role="combobox" autoComplete="off" placeholder="Où pars-tu ?" value={query} aria-autocomplete="list" aria-expanded={open} aria-controls="countries"
              aria-activedescendant={open&&options[active]?"opt-"+options[active].code:undefined}
              onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
              onChange={e=>{setExpanded(false);setQuery(e.target.value);setActive(0);setOpen(true)}}
              onKeyDown={e=>{
                if(e.key==="Escape"){setOpen(false);return}
                if(e.key==="Enter"&&open&&options[active]){e.preventDefault();pick(options[active].name)}
                if(["ArrowDown","ArrowUp"].includes(e.key)&&options.length){
                  e.preventDefault();setOpen(true);
                  const index=open?(active+(e.key==="ArrowDown"?1:-1)+options.length)%options.length:0;
                  setActive(index);
                  requestAnimationFrame(()=>document.getElementById("opt-"+options[index].code)?.scrollIntoView({block:"nearest"}));
                }
              }}/>
            {query&&<button aria-label="Effacer la destination" onClick={()=>pick("")}>×</button>}
          </div>
          {open&&<ul className={s.options} id="countries" role="listbox" aria-label="Pays">
            {options.map(({code,name},i)=><li key={code} role="option" aria-selected={i===active} id={"opt-"+code} onMouseDown={e=>e.preventDefault()} onClick={()=>pick(name)}><Flag code={code}/>{name}</li>)}
            {!options.length&&<li role="presentation">Aucun pays trouvé</li>}
          </ul>}
        </div>
        <label>Budget maximal avant remise
          <span className={s.input}><input type="number" placeholder="Sans limite" min="0" step="0.01" inputMode="decimal" value={budget} onChange={e=>setBudget(Number(e.target.value)<0?"":e.target.value)}/>€</span>
        </label>
        <div className={s.field}><span>{estimate?estimate+" Go minimum":"Données minimum"}</span>
          {!estimate&&<CompactSelect label="Données minimum" className={s.choice} minWidth={160} value={gb} onChange={setGB}
            options={[{value:"",label:"Tous volumes"},...[1,3,5,10,20,30,40,50].map(n=>({value:String(n),label:n+" Go"})),{value:"Infinity",label:"Illimitées"}]}/>}
        </div>
        <div className={s.field}><span>{estimate?duration+" j minimum":"Validité minimum"}</span>
          {!estimate&&<CompactSelect label="Validité minimum" className={s.choice} minWidth={160} value={days} onChange={setDays}
            options={[{value:"",label:"Toute durée"},...[1,3,7,10,14,15,21,30,60,90].map(n=>({value:String(n),label:n+" jour"+(n>1?"s":"")}))]}/>}
        </div>
      </div>
      <div className={`${s.presets} ${s.countryPresets}`}>{presets.map(code=>{
        const name=countryList.find(d=>d.code===code)!.name;
        return <button key={code} aria-pressed={selected?.code===code} onClick={()=>pick(selected?.code===code?"":name)}><Flag code={code}/>{name}</button>
      })}
        {(query||gb||days||budget||daily > 0)&&<button onClick={reset}>Réinitialiser</button>}
      </div>
      {dataChoices.length>0&&<div className={`${s.presets} ${s.dataPresets}`} role="group" aria-label="Volumes de données en accès rapide" data-count={dataChoices.length}>
        <span>Données · accès rapide</span>
        {dataChoices.map(n=><button type="button" key={n} aria-label={n+" Go et plus"} aria-pressed={Number(gb)===n} onClick={()=>{setExpanded(false);setGB(Number(gb)===n?"":String(n))}}>{n} Go +</button>)}
      </div>}
      <details className="mt-5 border-t border-current/15 pt-4">
        <summary className="cursor-pointer font-semibold">Combien de Go prévoir pour mon voyage ?</summary>
        <div className="grid gap-4 sm:grid-cols-2 mt-4">
          <label>Durée en jours
            <input className="block p-3 mt-1 rounded-xl w-full bg-page" type="number" min="1" max="90" value={trip} onChange={e=>{setTrip(e.target.value);setExpanded(false)}}/>
          </label>
          <div className={s.usageChoice}>Usage quotidien
            <CompactSelect label="Usage quotidien" className="mt-1" value={String(daily)} onChange={v=>{setDaily(Number(v));setExpanded(false)}}
              options={[{value:"0",label:"Filtres manuels"},{value:"250",label:"Plans et messages · 250 Mo"},{value:"750",label:"Réseaux et photos · 750 Mo"},{value:"2000",label:"Vidéo et partage · 2 Go"}]}/>
          </div>
        </div>
        <p className="text-sm mt-3">Estimation indicative, arrondie au Go supérieur. La vidéo et les sauvegardes peuvent augmenter ta consommation.</p>
        {!valid&&<p>Choisis entre 1 et 90 jours.</p>}
      </details>
      {!!estimate&&<p className="mt-4"><b>Environ {estimate} Go pour {duration} j</b> · <button className="underline" onClick={()=>setDaily(0)}>Revenir aux filtres manuels</button></p>}
    </section>
    {selected?.name===initial&&children}
    <div aria-live="polite" className={s.results}>
      {incomplete?<p>{options.length?"Sélectionne un pays dans la liste.":"Aucun pays trouvé. Vérifie le nom de ta destination."}</p>:
      !allPlans.length?<div className={s.notice}>
        <div aria-hidden="true">i</div><div><h2>{selected?selected.name+" · Tarifs indisponibles":"Tarifs momentanément indisponibles"}</h2>
          <p>Réessaie un peu plus tard pour consulter les tarifs à jour.</p>
          {!selected&&Object.keys(destinationLinks).length>0&&<p>Choisis un pays pour voir si un lien direct vers notre partenaire est disponible.</p>}</div>
      </div>:!selected?<div className={s.notice}><div aria-hidden="true"><IconExternal /></div><div>
        <h2>{new Set(allPlans.flatMap(o=>o.countries)).size} destinations {reportedPlans.length?"signalées par le flux partenaire":"couvertes"}</h2>
        <p>Choisis un pays pour comparer les forfaits disponibles sur place.</p>
      </div></div>:!results.length?reportedResults.length>0?<p>Les forfaits signalés par Awin sont affichés ci-dessous. Aucun lien de variante précis n’est confirmé pour ces critères.</p>:<p>Aucun forfait vérifié pour ces critères. {Number(budget)>0&&<>Le plafond s’applique avant remise. </>}<button onClick={reset}>Effacer les filtres</button></p>:<>
        <h2>{estimate&&!expanded?"Notre sélection · ":""}{results.length} forfait{results.length>1?"s":""} {selected?"· "+selected.name:""} </h2>
        <p>Forfaits locaux puis multi-pays, du moins cher au plus cher. Le budget filtre les prix avant remise.</p>
        <div className={s.offerPromo}>
          <div><strong>−15 % chez Simbye</strong><p>Utilise le code <b>{SIMBYE_CODE}</b> au moment de payer. Les prix avec code sont estimés.</p></div>
          <a href="#conditions-simbye">Conditions de la remise</a>
        </div>
        <p>GuidePhone peut recevoir une commission via ces liens. Elle ne modifie pas le classement.</p>
        {[{key:"local",title:"Forfaits pour "+selected.name,offers:shown.local},{key:"multi",title:"Forfaits multi-pays",offers:shown.multi}].map(group=>
          (group.offers.length>0 || group.key==="local"&&!shown.local.length)&&<section key={group.key} aria-labelledby={"esim-"+group.key} className={s.offerGroup}>
          <h3 id={"esim-"+group.key} className={s.groupHeading}>{group.title}<span>{group.offers.length} forfait{group.offers.length>1?"s":""}</span></h3>
          {group.key==="multi"?<p>Incluent {selected.name} et d’autres destinations.</p>:!group.offers.length?<p>Aucun forfait réservé à ce pays ne correspond à tes critères.</p>:null}
          {group.offers.length>0&&<div className={s.grid}>{group.offers.map(o=><article className={s.offerCard} key={o.provider+":"+o.id}>
          <div className={s.offerIdentity}><small>{o.name}</small><span>{o.provider}</span></div>
          <h4 className={s.plan}><b>{o.dataGB==="unlimited"?"Illimité":o.dataGB.toLocaleString("fr-FR")+" Go"}</b><span>{o.days} jour{o.days>1?"s":""}</span></h4>
          {o.provider==="Simbye"?<div className={s.offerPrice}>
            <span className={s.priceLabel}>Prix estimé avec le code</span>
            <strong>{price.format(simbyePrice(o.priceCents)/100)}</strong>
            <p>Sans code : <s>{price.format(o.priceCents/100)}</s></p>
            <p className={s.priceSaving}>−15 % avec <b>{SIMBYE_CODE}</b></p>
          </div>:<strong>{price.format(o.priceCents/100)}</strong>}
          <a className={s.offerAction} href={o.url} target="_blank" rel="sponsored noopener noreferrer">Voir ce forfait chez {o.provider} <IconExternal /></a>
          <details><summary>Destinations couvertes ({o.countries.length})</summary>
            <p>{countryList.filter(d=>o.countries.includes(d.code)).map(d=>d.name).join(", ")}</p></details>
          <p>{o.conditions}</p><small>Tarif relevé le {date.format(new Date(o.checkedAt))}</small>
          {o.promo&&<p>Code <b>{o.promo.code}</b> · {o.promo.terms}</p>}
          <small>Vérifie le prix final chez {o.provider} avant de payer.</small>
        </article>)}</div>}
          </section>)}
        {!!estimate && matches.length>3 && <button className="underline mt-4" onClick={()=>setExpanded(!expanded)}>{expanded?"Revenir au top 3":"Voir les "+matches.length+" forfaits"}</button>}
      </>}
      {selected&&reportedResults.length>0&&<section aria-label="Forfaits signalés par le flux Awin" className={s.offerGroup}>
        <h2>{reportedResults.length} forfait{reportedResults.length>1?"s":""} selon le flux Awin pour {selected.name}</h2>
        <p>Les volumes, durées et prix ci-dessous proviennent du flux officiel Simbye France sur Awin. Ce sont les tarifs communiqués au moment de la consultation, avant remise. La variante et le stock au moment de l’achat restent à vérifier chez Simbye.</p>
        {[{key:"local",title:"Forfaits pour "+selected.name,plans:reportedShown.local},{key:"multi",title:"Forfaits multi-pays",plans:reportedShown.multi}].map(group=>group.plans.length>0&&<section key={group.key} aria-labelledby={"awin-"+group.key} className={s.offerGroup}>
          <h3 id={"awin-"+group.key} className={s.groupHeading}>{group.title}<span>{group.plans.length} forfait{group.plans.length>1?"s":""}</span></h3>
          <div className={s.grid}>{group.plans.map(o=><article key={o.id}>
            <small>{o.name} · Simbye (flux Awin)</small>
            <h4 className={s.plan}><b>{o.dataGB==="unlimited"?"Illimité":o.dataGB.toLocaleString("fr-FR")+" Go"}</b><span>{o.days} jour{o.days>1?"s":""}</span></h4>
            <strong>{price.format(o.priceCents/100)}</strong>
            <small>Prix indiqué par Awin avant remise · <time dateTime={o.checkedAt}>{feedDate.format(new Date(o.checkedAt))}</time></small>
            <details><summary>Destinations couvertes ({o.countries.length})</summary><p>{countryList.filter(d=>o.countries.includes(d.code)).map(d=>d.name).join(", ")}</p></details>
            <p>{o.conditions}</p><small>Variante et stock à confirmer. Aucun lien de forfait précis vérifié.</small>
          </article>)}</div>
        </section>)}
        {!!estimate&&reportedMatches.length>3&&<button className="underline mt-4" onClick={()=>setExpanded(!expanded)}>{expanded?"Revenir aux 3 forfaits du flux":"Voir les "+reportedMatches.length+" forfaits du flux"}</button>}
      </section>}
      {fallback&&selected&&<aside aria-label="Lien partenaire en attendant les tarifs vérifiés" className={s.partnerFallback}>
        <p>Partenaire affilié · Accès direct</p>
        <h2>Forfaits Simbye : {selected.name}</h2>
        <p>Ce lien ouvre la fiche de destination chez Simbye, pas un forfait précis. Nous ne pouvons pas confirmer les tarifs, le stock ou la variante actuellement.</p>
        <p>Flux Awin consulté le <time dateTime={fallback.checkedAt}>{feedDate.format(new Date(fallback.checkedAt))}</time>. Vérifie les conditions et le prix chez le partenaire avant d’acheter.</p>
        <a className="btn btn-primary" href={fallback.url} target="_blank" rel="sponsored noopener noreferrer">Voir les forfaits chez Simbye <IconExternal /></a>
        <p>GuidePhone peut percevoir une commission via ce lien.</p>
      </aside>}
    </div>
  </>;
}
