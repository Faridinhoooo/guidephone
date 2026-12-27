// Aides à la décision d'une fiche : verdict en une phrase, « Achète-le si / Évite-le si », alternatives et duels.
//
// Règles (les mêmes que le reste du site) :
//  - uniquement des données publiées et sourcées : une donnée absente n'est jamais un défaut ni un atout ;
//  - jamais de qualité photo déduite des mégapixels, jamais d'autonomie réelle déduite des seuls mAh
//    (la capacité est présentée comme « annoncée ») ;
//  - les avis de la presse ne comptent qu'à partir de deux tests concordants (src/lib/reviews.ts).

import { segmentOf } from "./chips";
import { untilPhrase, type Deadline } from "./support";
import type { CatalogCardPrice } from "./catalog-price";
import type { PressReviews } from "./reviews";
import { positioning } from "./duelContext";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const dec = (v: number) => String(v).replace(".", ",");
const joinFr = (p: string[]) => (p.length <= 1 ? p.join("") : `${p.slice(0, -1).join(", ")} et ${p[p.length - 1]}`);

export interface VerdictInput {
  specs: Record<string, unknown>;
  measured: Record<string, unknown>;
  security: Deadline;
  reviews: PressReviews;
  ram: number | null;
  /** Modèle d'importation (pas de garantie constructeur en France). */
  imported: boolean;
}

interface Point {
  /** Ordre d'importance : le plus fort d'abord. */
  w: number;
  /** Pour la phrase de tête : « une grosse batterie ». */
  short: string;
  /** Pour la liste : « tu veux tenir longtemps loin d'une prise (6 000 mAh annoncés) ». */
  long: string;
  /** Thème, pour ne jamais dire une chose et son contraire. */
  theme: "photo" | "jeux" | "rapidite" | "batterie" | "suivi" | "format" | "eau" | "charge" | "garantie" | "memoire";
}

export interface Verdict {
  headline: string;
  buyIf: string[];
  avoidIf: string[];
}

function strengths(i: VerdictInput): Point[] {
  const s = i.specs;
  const out: Point[] = [];
  const months = i.security.monthsLeft;
  if (months !== null && months >= 60 && i.security.state === "en_cours")
    out.push({ w: 9, theme: "suivi", short: "un suivi logiciel long", long: `tu veux le garder longtemps : correctifs de sécurité annoncés ${untilPhrase(i.security)}` });
  else if (i.security.state === "inconnue" && (i.security.announcedYears ?? 0) >= 6)
    out.push({ w: 7, theme: "suivi", short: "un suivi logiciel long annoncé", long: `tu veux le garder longtemps : ${dec(i.security.announcedYears!)} ans de correctifs annoncés par le fabricant` });

  const photo = i.reviews.photo?.verdict;
  const zoom = num(s.optical_zoom);
  if (photo === "tres_bon")
    out.push({ w: 10, theme: "photo", short: "la photo", long: `la photo compte beaucoup pour toi : jugée très bonne par ${i.reviews.photo!.count} tests publiés` });
  else if (zoom !== null && zoom >= 3 && photo !== "faible")
    out.push({ w: 6, theme: "photo", short: "un vrai zoom optique", long: `tu photographies souvent de loin : téléobjectif ${dec(zoom)}x annoncé` });

  const tier = num(s.chip_tier), hz = num(s.refresh_hz), score = num(s.chip_score), gaming = num(s.chip_gaming);
  const chipLabel = typeof s.chip === "string" ? `puce ${s.chip}` : "puce";
  // « Jeux exigeants » : seulement si l'indice jeux mesuré (sous-score GPU des tests publiés) est de tout premier
  // rang (≥ 85). Une puce rapide au quotidien mais au GPU moyen (ex. Google Tensor, pensée pour la photo et l'IA)
  // est présentée comme rapide, pas comme une puce de joueur.
  const gamer = gaming !== null ? gaming >= 85 : tier !== null && tier >= 5;
  if (gamer && score !== null)
    out.push({ w: 8, theme: "jeux", short: "la puissance", long: `tu joues à des jeux exigeants : ${chipLabel} parmi les plus puissantes du marché${hz && hz >= 120 ? `, écran ${hz} Hz` : ""}` });
  else if (tier !== null && tier >= 4 && score !== null)
    out.push({ w: 4, theme: "rapidite", short: "la rapidité", long: `tu veux un téléphone rapide au quotidien et beaucoup d'applis ouvertes : ${chipLabel}` });

  const auto = i.reviews.autonomie?.verdict;
  const mah = num(s.battery_mah);
  if (auto === "tres_bon")
    out.push({ w: 9, theme: "batterie", short: "l'autonomie", long: `tu veux tenir toute la journée sans recharger : autonomie jugée très bonne par ${i.reviews.autonomie!.count} tests` });
  else if (mah !== null && mah >= 5500 && auto !== "faible")
    out.push({ w: 6, theme: "batterie", short: "une grosse batterie", long: `tu veux une grosse batterie : ${mah.toLocaleString("fr-FR")} mAh annoncés (une capacité, pas une mesure d'autonomie)` });

  const w = num(s.width_mm), g = num(s.weight_g), inch = num(s.screen_in);
  if (w !== null && g !== null && w <= 71.5 && g <= 180)
    out.push({ w: 7, theme: "format", short: "un format compact", long: `tu veux un téléphone qui tient dans une main : ${dec(w)} mm de large, ${dec(g)} g` });
  else if (inch !== null && inch >= 6.8 && i.reviews.autonomie?.verdict !== "faible")
    out.push({ w: 3, theme: "format", short: "un grand écran", long: `tu regardes beaucoup de vidéos : écran de ${dec(inch)}″` });

  const ip = typeof s.ip === "string" ? s.ip : "";
  if (/IP6[89]/.test(ip)) out.push({ w: 2, theme: "eau", short: "l'étanchéité", long: `il doit survivre à la pluie ou à une chute dans l'eau : certification ${ip.match(/IP6[89]K?/)![0]}` });

  const watt = num(s.charge_w);
  if (watt !== null && watt >= 65) out.push({ w: 3, theme: "charge", short: "une charge très rapide", long: `tu oublies souvent de le recharger : charge filaire ${watt} W annoncée` });
  return out;
}

function weaknesses(i: VerdictInput): Point[] {
  const s = i.specs;
  const out: Point[] = [];
  const d = i.security;
  if (d.state === "periode_terminee" || d.state === "support_termine")
    out.push({ w: 10, theme: "suivi", short: "un suivi de sécurité terminé", long: "tu comptes t'en servir pour ta banque ou tes papiers : sa période de correctifs de sécurité est terminée" });
  else if (d.state === "en_cours" && d.monthsLeft !== null && d.monthsLeft < 24)
    out.push({ w: 8, theme: "suivi", short: "un suivi logiciel court", long: `tu veux le garder plus de deux ans : correctifs annoncés ${d.precision === "mois" ? "jusqu'en" : "jusqu'au"} ${d.dateLabel} seulement` });
  else if (d.state === "inconnue" && !d.announcedYears)
    out.push({ w: 5, theme: "suivi", short: "aucune durée de mises à jour publiée", long: "tu veux une durée de mises à jour garantie : le fabricant n'en publie aucune pour ce modèle" });

  if (i.reviews.photo?.verdict === "faible")
    out.push({ w: 9, theme: "photo", short: "une photo en retrait", long: `la photo est ta priorité : jugée faible par ${i.reviews.photo.count} tests publiés` });
  if (i.reviews.autonomie?.verdict === "faible")
    out.push({ w: 9, theme: "batterie", short: "une autonomie juste", long: `tu es loin d'une prise toute la journée : autonomie jugée faible par ${i.reviews.autonomie.count} tests` });

  const tier = num(s.chip_tier), gm = num(s.chip_gaming);
  if (tier !== null && tier <= 2) out.push({ w: 6, theme: "jeux", short: "une puce modeste", long: `tu joues à des jeux 3D récents : puce d'entrée de gamme (niveau ${tier}/5)` });
  else if (gm !== null && gm < 55 && tier !== null && tier >= 4)
    out.push({ w: 5, theme: "jeux", short: "une puce moins à l'aise en jeu 3D", long: `tu joues beaucoup à des jeux 3D exigeants : rapide au quotidien, mais partie graphique moyenne dans les tests publiés` });

  const g = num(s.weight_g), w = num(s.width_mm);
  if (g !== null && g >= 215) out.push({ w: 5, theme: "format", short: "un poids élevé", long: `tu veux un téléphone léger : ${dec(g)} g` });
  else if (w !== null && w >= 77.5) out.push({ w: 4, theme: "format", short: "un format large", long: `tu as de petites mains : ${dec(w)} mm de large` });

  if (i.ram !== null && i.ram < 6) out.push({ w: 4, theme: "memoire", short: "peu de mémoire vive", long: `tu jongles entre beaucoup d'applications : ${dec(i.ram)} Go de mémoire vive` });
  if (i.imported) out.push({ w: 7, theme: "garantie", short: "pas de garantie constructeur en France", long: "tu veux le service après-vente du fabricant en France : c'est un modèle d'importation" });
  return out;
}

const SEG_FR = { entree: "Un entrée de gamme", milieu: "Un milieu de gamme", haut: "Un haut de gamme" } as const;

/** Verdict factuel. Null si les données ne permettent rien dire d'utile. */
export function verdict(i: VerdictInput): Verdict | null {
  const pros = strengths(i).sort((a, b) => b.w - a.w);
  // Une faiblesse n'est jamais dite sur un thème déjà présenté comme un atout.
  const proThemes = new Set(pros.map((p) => p.theme));
  const cons = weaknesses(i).filter((c) => !proThemes.has(c.theme)).sort((a, b) => b.w - a.w);
  if (!pros.length && !cons.length) return null;
  const seg = segmentOf(i.specs);
  const subject = seg ? SEG_FR[seg] : "Un smartphone";
  const top = pros.slice(0, 2).map((p) => p.short);
  const headline = top.length
    ? `${subject} qui mise sur ${joinFr(top)}${cons.length ? `, mais ${cons[0].short}` : ""}.`
    : `${subject} sans point fort démontré par nos données. À savoir : ${cons[0].short}.`;
  return { headline, buyIf: pros.slice(0, 3).map((p) => p.long), avoidIf: cons.slice(0, 3).map((c) => c.long) };
}

// ───────── Alternatives ─────────

export interface AltCandidate {
  id: string;
  name: string;
  os: "ios" | "android" | null;
  form_factor: string | null;
  release_date: string | null;
  /** Gamme de lancement, distincte de la puissance actuelle (avis relu ou famille). */
  launchTier?: number;
  /** Prix le plus bas relevé (neuf, sinon reconditionné), null si aucun. */
  price: number | null;
  priceOffer?: CatalogCardPrice;
  specs: Record<string, unknown>;
}

export interface Alternative {
  kind: "moins_cher" | "mieux" | "compact";
  basis: "price" | "peer";
  title: string;
  model: AltCandidate;
  reason: string;
}

const priceOf = (m: AltCandidate) => m.price;
const chip = (m: AltCandidate) => num(m.specs.chip_score);
const eur = (n: number) => `${Math.round(n)} €`;

/** Deux prix connus, de même état : un prix reconditionné ne doit pas servir de rabais sur du neuf.
 * Les frais inconnus restent signalés comme tels, sans assimilation à un total garanti. */
const comparablePrices = (a: AltCandidate, b: AltCandidate) =>
  a.price !== null && b.price !== null &&
  (!a.priceOffer || !b.priceOffer || a.priceOffer.condition === b.priceOffer.condition);
const priceQualifier = (a: AltCandidate, b: AltCandidate) =>
  a.priceOffer && b.priceOffer && (a.priceOffer.kind !== "total" || b.priceOffer.kind !== "total")
    ? " sur les montants relevés (frais à vérifier)" : " au plus bas relevé";
const knownFormat = (m: AltCandidate) => ["classique", "pliable", "clapet", "durci"].includes(m.form_factor ?? "");
const position = (m: AltCandidate) => positioning(m.id, m.release_date, m.launchTier);

/**
 * Trois alternatives au plus, chacune justifiée par des données connues pour les deux modèles.
 * Les seuils de prix restent les mêmes dans un état comparable : -15 %, +35 %, +20 %.
 * Sans prix de référence, une seule suggestion de format : même gamme de lancement,
 * année de sortie à un an près et indice de puce à dix points près, jamais de prix imputé.
 * Un livre pliant, un clapet, un classique ou un durci ne sont pas interchangeables.
 */
export function alternatives(target: AltCandidate, pool: AltCandidate[]): Alternative[] {
  const p = priceOf(target), c = chip(target), inch = num(target.specs.screen_in);
  if (!target.os || !knownFormat(target) || c === null) return [];
  const same = pool.filter((m) => m.id !== target.id && m.os === target.os &&
    m.form_factor === target.form_factor && chip(m) !== null);
  const out: Alternative[] = [];
  const used = new Set<string>();
  if (p !== null) {
    const cheaper = same
      .filter((m) => comparablePrices(target, m) && priceOf(m)! <= p * 0.85 && chip(m)! >= c - 10)
      .sort((a, b) => chip(b)! - chip(a)! || priceOf(a)! - priceOf(b)! || a.id.localeCompare(b.id))[0];
    if (cheaper) {
      used.add(cheaper.id);
      const gap = chip(cheaper)! - c;
      out.push({
        kind: "moins_cher", basis: "price", title: gap > 10 ? "Moins cher et plus puissant" : "Moins cher, presque aussi puissant", model: cheaper,
        reason: `${eur(p - priceOf(cheaper)!)} de moins${priceQualifier(target, cheaper)}, puce ${gap > 0 ? "plus puissante" : gap === 0 ? "aussi puissante" : "de niveau proche"}.`,
      });
    }
    const better = same
      .filter((m) => !used.has(m.id) && comparablePrices(target, m) && priceOf(m)! > p && priceOf(m)! <= p * 1.35 && chip(m)! >= c + 8)
      .sort((a, b) => chip(b)! - chip(a)! || priceOf(a)! - priceOf(b)! || a.id.localeCompare(b.id))[0];
    if (better) {
      used.add(better.id);
      out.push({
        kind: "mieux", basis: "price", title: "Un cran au-dessus", model: better,
        reason: `Pour ${eur(priceOf(better)! - p)} de plus${priceQualifier(target, better)}, une puce nettement plus puissante.`,
      });
    }
  }
  if (inch !== null) {
    const t = position(target);
    const compact = same
      .filter((m) => {
        if (used.has(m.id) || num(m.specs.screen_in) === null || Math.round((inch - num(m.specs.screen_in)!) * 100) < 30 ||
          Math.abs(chip(m)! - c) > 10) return false;
        if (p !== null) return comparablePrices(target, m) && priceOf(m)! <= p * 1.2;
        const q = position(m);
        return t.year !== null && q.year !== null && t.tier !== undefined && q.tier === t.tier && Math.abs(t.year - q.year) <= 1;
      })
      .sort((a, b) => {
        if (p !== null) return Math.abs(priceOf(a)! - p) - Math.abs(priceOf(b)! - p) ||
          Math.abs(chip(a)! - c) - Math.abs(chip(b)! - c) || a.id.localeCompare(b.id);
        // Sans prix, ni bonus de gratuité, ni préférence pour un modèle coûteux.
        return Math.abs(position(a).year! - t.year!) - Math.abs(position(b).year! - t.year!) ||
          Math.abs(chip(a)! - c) - Math.abs(chip(b)! - c) || a.id.localeCompare(b.id);
      })[0];
    if (compact)
      out.push({
        kind: "compact", basis: p === null ? "peer" : "price", title: "Un modèle comparable, en plus petit", model: compact,
        reason: `Écran de ${dec(num(compact.specs.screen_in)!)}″ au lieu de ${dec(inch)}″, puce de niveau proche${p === null
          ? `, même gamme de lancement (${position(compact).year}).`
          : `, ${priceOf(compact)! === p ? "même montant" : priceOf(compact)! < p ? `${eur(p - priceOf(compact)!)} de moins` : `${eur(priceOf(compact)! - p)} de plus`}${priceQualifier(target, compact)}.`}`,
      });
  }
  return out;
}

// ───────── Duels « X vs Y » ─────────

export const DUEL_SEP = "-vs-";

/** Adresse canonique d'un duel : les deux identifiants dans l'ordre alphabétique (une seule page par paire). */
export function duelSlug(a: string, b: string): string {
  return [a, b].sort().join(DUEL_SEP);
}

export function parseDuel(slug: string): [string, string] | null {
  const parts = slug.split(DUEL_SEP);
  if (parts.length !== 2 || !parts[0] || !parts[1] || parts[0] === parts[1]) return null;
  return [parts[0], parts[1]];
}

// Sélection éditoriale limitée aux duels utiles même sans prix comparable.
const EDITORIAL_DUEL_PAIRS = [
  ["redmi-17-5g", "redmi-note-17-5g"],
  ["apple-iphone-17-pro", "apple-iphone-18-pro"],
] as const;

function editorialDuelPairs(pool: readonly AltCandidate[]): [string, string][] {
  const available = new Set(pool.map(m => m.id));
  return EDITORIAL_DUEL_PAIRS.filter(([a, b]) => available.has(a) && available.has(b))
    .map(([a, b]) => [a, b]);
}

export function editorialDuelPeers(id: string, pool: readonly AltCandidate[]): AltCandidate[] {
  const byId = new Map(pool.map(m => [m.id, m]));
  return editorialDuelPairs(pool).flatMap(([a, b]) => a === id ? [byId.get(b)!] : b === id ? [byId.get(a)!] : []);
}

/** Paires de duels à publier : alternatives et sélection éditoriale, sans doublon. */
export function duelPairs(pool: AltCandidate[]): [string, string][] {
  const seen = new Map<string, [string, string]>();
  for (const m of pool) for (const a of alternatives(m, pool)) {
    const slug = duelSlug(m.id, a.model.id);
    if (!seen.has(slug)) seen.set(slug, slug.split(DUEL_SEP) as [string, string]);
  }
  for (const [a, b] of editorialDuelPairs(pool)) {
    const slug = duelSlug(a, b);
    if (!seen.has(slug)) seen.set(slug, slug.split(DUEL_SEP) as [string, string]);
  }
  return [...seen.values()];
}
