import { describe,expect,it } from "vitest";
import { catalogueFige,FIGE } from "./fixtures/classement/profils";
import { quality, type Answers } from "../src/lib/engine";
import { priorityDisplay, priorityPressDetails } from "../src/components/priority-display";
import type { Note } from "../src/lib/review";

const answers:Answers={budget:1000,conditions:["neuf"],priorities:["photo"],os:"android",usage:"moyen",usages:[]};
const note:Note={key:"photo",label:"Photo",value:3,estimate:false};
const flip=catalogueFige().find(m=>m.id==="samsung-galaxy-z-flip7-fe")!;

describe("repères affichés, sans transformation du classement",()=>{
 it("reproduit le Galaxy Z Flip7 FE : indice interne 3, avis correct, aucun faux /10",()=>{
  expect(flip.specs.chip).toBe("Exynos 2400");
  const raw=quality("photo",{model:flip,config:flip.configs[0],total:null},answers,FIGE);
  expect(Math.round(raw.value!*10)).toBe(3);
  expect(priorityDisplay(note,flip,answers)).toEqual({kind:"fact",text:"Correcte",basis:"Tests spécialisés"});
  const press=priorityPressDetails([note],flip,answers);
  expect(press.find(p=>p.aspect==="photo")).toMatchObject({observation:null,sources:flip.reviews?.photo?.sources});
  expect(press.every(p=>p.aspect==="photo"||p.observation!==null)).toBe(true);
  expect(quality("photo",{model:flip,config:flip.configs[0],total:null},answers,FIGE)).toEqual(raw);
 });
 it("affiche les points DXOMARK exacts si mesure directe, jamais le score d'un jumeau",()=>{
  const base={...flip,reviews:{},measured:{photo_dxomark:135}};
  expect(priorityDisplay(note,base,answers)).toEqual({kind:"fact",text:"DXOMARK : 135 pts"});
  expect(priorityDisplay(note,{...base,measured:{},specs:{...base.specs,photo_dxomark_jumeau:135}},answers)).toEqual({kind:"hidden"});
 });
 it("distingue la préférence de zoom de la qualité photo générale",()=>{
  expect(priorityDisplay(note,flip,{...answers,preferZoom:true})).toMatchObject({kind:"fact",text:"Sans téléobjectif"});
  expect(priorityDisplay(note,{...flip,specs:{...flip.specs,optical_zoom:3,cameras:"50 Mpx principal, 12 Mpx téléobjectif"}},{...answers,preferZoom:true})).toMatchObject({kind:"fact",text:"Zoom optique ×3"});
 });
 it("n'invente aucun chiffre vidéo ou autonomie sans tests, et conserve les indices d'autres qualités",()=>{
  const unknown={...flip,reviews:{},measured:{}};
  expect(priorityDisplay({...note,key:"video"},unknown,answers)).toEqual({kind:"hidden"});
  expect(priorityDisplay({...note,key:"autonomie"},unknown,answers)).toEqual({kind:"hidden"});
  expect(priorityDisplay({...note,key:"fluidite",value:8},unknown,answers)).toEqual({kind:"index",value:8});
 });
});
