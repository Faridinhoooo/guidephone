import { dxomarkPhoto, dxomarkVideo, telephotoStatus, type Answers, type CandidateModel } from "../lib/engine";
import { ASPECTS, aspectPhrase, reviewDisplayVerdict, type Verdict } from "../lib/reviews";
import type { Note } from "../lib/review";

type Display = {kind:"fact"; text:string; basis?:string} | {kind:"index"; value:number|null} | {kind:"hidden"};
const WORD: Record<Verdict,string> = { tres_bon:"Très bonne", correct:"Correcte", faible:"Faible", partage:"Avis partagés" };

/** Rendu seulement : l'indice de sélection n'est pas une note de qualité absolue.
 * Les notes internes, les choix du podium et les prix conservent leurs valeurs. */
export function priorityDisplay(note: Note, model: CandidateModel, answers: Answers): Display {
  const key=note.key;
  if (key==="photo" && answers.preferZoom) {
    const tele=telephotoStatus(model.specs);
    const zoom=model.specs.optical_zoom;
    if (tele==="non") return {kind:"fact",text:"Sans téléobjectif",basis:"Équipement annoncé"};
    if (tele==="oui") return {kind:"fact",text:typeof zoom==="number"&&zoom>1?`Zoom optique ×${zoom.toLocaleString("fr-FR")}`:"Téléobjectif",basis:"Équipement annoncé"};
    return {kind:"hidden"};
  }
  if (key==="photo" || key==="video" || key==="autonomie") {
    const verdict=reviewDisplayVerdict(model.reviews?.[key]);
    if (key==="autonomie" && typeof model.measured.autonomy_h==="number" && Number.isFinite(model.measured.autonomy_h)) return {kind:"fact",text:`${model.measured.autonomy_h.toLocaleString("fr-FR")} h`,basis:"Étiquette énergie UE"};
    const dx=key==="photo"?dxomarkPhoto(model):key==="video"?dxomarkVideo(model):null;
    const points=dx&&!dx.twin?`DXOMARK : ${dx.score} pts`:undefined;
    if(verdict) return {kind:"fact",text:WORD[verdict],basis:points??"Tests spécialisés"};
    if(points) return {kind:"fact",text:points};
    return {kind:"hidden"};
  }
  return {kind:"index",value:note.value};
}

/** Conserver les liens et les observations complémentaires, sans répéter la note qualitative déjà affichée. */
export function priorityPressDetails(notes: Note[], model: CandidateModel, answers: Answers) {
  return ASPECTS.flatMap(aspect=>{
    const review=model.reviews?.[aspect];
    const verdict=reviewDisplayVerdict(review);
    if(!review||!verdict) return [];
    const note=notes.find(n=>n.key===aspect);
    const display=note?priorityDisplay(note,model,answers):null;
    const repeated=display?.kind==="fact"&&display.text===WORD[verdict];
    return [{aspect,label:aspect==="video"?"Vidéo":aspect==="photo"?"Photo":"Autonomie",observation:repeated?null:aspectPhrase(aspect,verdict),sources:review.sources}];
  });
}
