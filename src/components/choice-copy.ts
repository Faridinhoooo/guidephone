import { isFresh, dxomarkPhoto, dxomarkVideo, formatMatches, PRIORITY_LABELS, telephotoStatus, video4k60, type Answers, type Choice, type Priority } from "../lib/engine";
import { le } from "../lib/explain";
import { euros } from "../lib/format";
import { securityDeadline, untilPhrase } from "../lib/support";
import { SCREEN_EVIDENCE } from "../lib/measured-screen-evidence";

const number = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
const fr = (v: number) => v.toLocaleString("fr-FR");
const camera = (p: Priority, c: Choice) => p === "photo" ? dxomarkPhoto(c.model) : dxomarkVideo(c.model);
const zoom = (c: Choice) => telephotoStatus(c.model.specs) === "oui" ? number(c.model.specs.optical_zoom) : null;

// Une différence de prix ne transforme jamais un ancien relevé en économie disponible.
export function choiceCopy(c: Choice, first: Choice, a: Answers, today: Date): string | null {
  const p = a.priorities[0], s = c.model.specs, other = first.model.id !== c.model.id;
  const ref = first.model.name, hours = number(c.model.measured.autonomy_h);
  const security = securityDeadline(c.model.support, today);
  const unknown = a.priorities.find(k => k !== "prix" && (c.coverage?.[k] === "inconnu" || c.norms?.[k] === null));
  let limit = unknown ? `Les données manquent pour évaluer ${PRIORITY_LABELS[unknown]}.` : "";
  let benefit = "", fact = "";
  if (c.role === "mesure" && c.measurementProof) {
    const m = SCREEN_EVIDENCE.find(v => v.modelId === c.model.id);
    const r = SCREEN_EVIDENCE.find(v => v.url === c.measurementProof?.referenceUrl);
    if (m && r) return `Le laboratoire des Numériques a mesuré ${fr(m.nits)} cd/m² sur cet écran${m.surface === "inner" ? " intérieur" : ""} contre ${fr(r.nits)} pour ${le(c.measurementProof.referenceName)}. En usage mixte, il a tenu ${Math.floor(m.batteryMinutes / 60)} h ${String(m.batteryMinutes % 60).padStart(2,"0")} contre ${Math.floor(r.batteryMinutes / 60)} h ${String(r.batteryMinutes % 60).padStart(2,"0")}.`;
  }
  if (c.role === "reference") return `${hours ? "L’étiquette énergie indique " + fr(hours) + " h à neuf. " : ""}En laboratoire, ${le(ref)} a obtenu de meilleurs résultats pour l’écran.`;
  if (other && c.role === "valeur" && c.kind === "verifie" && first.kind === "verifie" && c.total !== null && first.total !== null && first.total > c.total)
    benefit = `À capacité égale, il coûte ${euros(first.total - c.total)} de moins que ${le(ref)}.`;
  else if (other && c.role === "piste" && c.kind === "date" && first.kind === "date" &&
    c.dated?.observedAt && c.dated.observedAt.slice(0,10) === first.dated?.observedAt.slice(0,10) &&
    c.offer.condition === first.offer.condition && c.config.storage_gb > 0 && c.config.storage_gb === first.config.storage_gb &&
    (c.offer.condition === "neuf" || (c.offer.condition === "reconditionne" && c.offer.grade?.trim() && c.offer.grade === first.offer.grade &&
      c.offer.battery_note?.trim() && c.offer.battery_note === first.offer.battery_note && c.offer.warranty?.trim() && c.offer.warranty === first.offer.warranty)) &&
    c.total !== null && first.total !== null && c.total < first.total)
    benefit = `À stockage égal, son prix était inférieur à celui de ${ref} le ${c.dated.observedAt.slice(0,10).split("-").reverse().join("/")}.`;
  else if (other && c.kind === "verifie" && first.kind === "date") benefit = "Son prix a été vérifié plus récemment que celui du premier choix.";
  else if (other && c.config.storage_gb > first.config.storage_gb && first.config.storage_gb > 0)
    benefit = `Il offre ${fr(c.config.storage_gb)} Go de stockage contre ${fr(first.config.storage_gb)} Go pour ${le(ref)}.`;

  if (other && !benefit && first.offer.condition === "reconditionne" && c.offer.condition === "reconditionne" &&
      first.offer.grade && c.offer.grade && c.offer.grade !== first.offer.grade)
    benefit = `Ce modèle est vendu en « ${c.offer.grade} » contre « ${first.offer.grade} » pour ${le(ref)}.`;

  if (p === "photo" || p === "video") {
    const test = camera(p,c), peer = camera(p,first), z = zoom(c), z0 = zoom(first);
    const aspect = p === "photo" ? "photo" : "vidéo";
    const noScore = c.model.reviews?.[p]?.sources.length
      ? `Des essais spécialisés existent ; aucun score DXOMARK en ${aspect} n’est intégré pour ce modèle.`
      : `Aucun score DXOMARK en ${aspect} n’est intégré pour ce modèle.`;
    if (p === "photo" && z) fact = !other && !c.weakPrimary && !unknown && test && !test.twin
      ? `Pour les sujets éloignés, je te conseille ${le(c.model.name)}. Son téléobjectif ${fr(z)}× te permet de cadrer plus serré sans te rapprocher.`
      : `Avec son téléobjectif ${fr(z)}×, tu peux cadrer un sujet de loin.`;
    else if (p === "video" && video4k60(s)) fact = "Il filme en 4K à 60 images par seconde pour des mouvements fluides.";
    else if (s.ois === true) fact = "La stabilisation optique réduit les effets des mouvements de la main.";
    if (test && !test.twin && !(p === "photo" && a.preferZoom)) {
      if (other && peer && !peer.twin && peer.score - test.score >= 3)
        limit ||= `En ${aspect}, DXOMARK lui donne ${test.score} points contre ${peer.score} pour ${le(ref)}.`;
      else if (other && peer && !peer.twin && !limit) fact = `En ${aspect}, DXOMARK lui donne ${test.score} points contre ${peer.score} pour ${le(ref)}.`;
      else if (!fact || (other && (!peer || peer.twin))) fact = `DXOMARK lui attribue ${test.score} points en ${aspect} sur ce modèle.`;
    } else if (test?.twin) limit ||= `Le score DXOMARK en ${aspect} provient d’un modèle voisin, pas d’un test DXOMARK de cet appareil.`;
    if (other && p === "photo" && z && z0 && z < z0) {
      limit ||= `Pour les sujets éloignés, ${le(ref)} garde l’avantage avec son zoom ${fr(z0)}× contre ${fr(z)}×.`;
      fact = s.ois === true ? "Sa stabilisation optique aide à photographier à main levée." : "";
    }
    if (!test && !fact && !limit) limit = noScore;
    if (!benefit && other && !test?.twin && a.priorities.includes("autonomie") && number(s.charge_w) && number(first.model.specs.charge_w) &&
        Number(s.charge_w) > Number(first.model.specs.charge_w))
      benefit = `Pour la recharge, il accepte jusqu’à ${s.charge_w} W contre ${first.model.specs.charge_w} W pour ${le(ref)}.`;
    if (benefit && limit && !unknown && !test?.twin) fact = "";
    if (!test && !limit && c.coverage?.[p] === "fiche" && !(p === "photo" && a.preferZoom && z))
      limit = noScore;
  } else if (p === "autonomie") {
    if (hours) fact = `L’étiquette énergie indique ${fr(hours)} h d’autonomie à neuf.`;
    else if (number(s.battery_mah)) fact = `La batterie offre ${fr(Number(s.battery_mah))} mAh, sans durée mesurée comparable.`;
  } else if (p === "une_main" && number(s.width_mm)) fact = `Il mesure ${fr(Number(s.width_mm))} mm de large${number(s.weight_g) ? " et pèse " + fr(Number(s.weight_g)) + " g" : ""}.`;
  else if (p === "longevite" && security.dateLabel && security.state === "en_cours") fact = `Les correctifs de sécurité sont prévus ${untilPhrase(security)}.`;
  else if (p === "resistance" && typeof s.ip === "string" && /^IP[0-9X]/.test(s.ip)) fact = `Le fabricant annonce une protection ${s.ip}.`;
  else if (p === "ecran" && number(s.screen_in) && number(s.refresh_hz)) fact = `Son écran de ${fr(Number(s.screen_in))} pouces peut atteindre ${fr(Number(s.refresh_hz))} Hz selon le mode.`;
  else if ((p === "jeux" || p === "fluidite") && typeof s.chip === "string" && number(s.chip_score))
    fact = number(c.config.ram_gb) ? `Il associe la puce ${s.chip} à ${c.config.ram_gb} Go de mémoire vive.` : `Il utilise la puce ${s.chip}.`;
  else if (p === "prix" && !other && c.kind === "verifie" && c.total !== null && c.total < a.budget)
    fact = `Il te reste ${euros(a.budget - c.total)} sur ton budget, frais inclus.`;

  if (c.weakPrimary && !unknown && !limit) limit = `Il reste limité pour ${PRIORITY_LABELS[p]}.`;
  else if (a.size && !formatMatches(c.model,a.size)) limit ||= "Son format diffère de ta préférence.";
  if (c.role === "avantage" && c.roleReason && !/selon GuidePhone/i.test(c.roleReason)) {
    benefit = c.roleReason.startsWith("Téléobjectif") && zoom(c)
      ? `Pour photographier de loin, son téléobjectif ${fr(zoom(c)!)}× offre le plus fort grossissement de la sélection.`
      : c.roleReason;
    fact = "";
  }
  if (!security.atLeast && security.monthsLeft !== null && security.monthsLeft < 12 && !limit)
    limit = security.monthsLeft <= 0 ? "La période de suivi de sécurité indiquée est terminée." : "Il reste moins d’un an de suivi de sécurité prévu.";
  return [benefit, fact, limit].filter(Boolean).join(" ") || null;
}

// Seuils de comparaison déjà utilisés par les rôles du podium, sans modifier la sélection.
export function budgetBenefit(base: Choice, next: Choice, gains: Priority[], a: Answers, today: Date): string | null {
  if (base.total === null || next.total === null || [base,next].some(c => c.kind !== "verifie" || c.offer.stock !== "en_stock" || !isFresh(c.offer,today)) ||
      base.model.id === next.model.id || Math.round((next.total - base.total) * 100) > 10000 || next.total <= a.budget || next.total > a.budget + 100 ||
      base.offer.condition !== next.offer.condition || next.config.storage_gb < base.config.storage_gb ||
      (a.size && formatMatches(base.model,a.size) && !formatMatches(next.model,a.size))) return null;
  if (base.offer.condition !== "neuf" && (!base.offer.grade?.trim() || base.offer.grade !== next.offer.grade ||
      /inconnu|non (?:publié|précisé|renseigné)|sans grade|^n\/?a$|^[-—]$/i.test(base.offer.grade))) return null;
  for (const p of a.priorities) {
    if (!gains.includes(p)) continue;
    if (p === "autonomie") {
      const x = number(next.model.measured.autonomy_h), y = number(base.model.measured.autonomy_h);
      if (x && y && x-y >= 5) return `L’étiquette énergie indique ${fr(x)} h d’autonomie à neuf contre ${fr(y)} h.`;
    }
    if (p === "photo" && a.preferZoom) {
      const x = zoom(next), y = zoom(base);
      if (x && y && x-y >= 1) return `Pour les sujets éloignés, le zoom optique passe de ${fr(y)}× à ${fr(x)}×.`;
    } else if (p === "photo" || p === "video") {
      const x = camera(p,next), y = camera(p,base);
      if (x && y && !x.twin && !y.twin && x.score-y.score >= 5)
        return `En ${p === "photo" ? "photo" : "vidéo"}, DXOMARK lui attribue ${x.score} points contre ${y.score}.`;
    }
    if (p === "fluidite" || p === "jeux") {
      const key = p === "jeux" ? "chip_gaming" : "chip_score";
      const x = number(next.model.specs[key]), y = number(base.model.specs[key]);
      const ram = number(next.config.ram_gb), previous = number(base.config.ram_gb);
      if (x && y && x-y >= 10 && ram && previous && ram-previous >= 2)
        return `Une puce plus performante et ${ram} Go de mémoire vive au lieu de ${previous} Go.`;
    }
    if (p === "une_main") {
      const x = number(next.model.specs.width_mm), y = number(base.model.specs.width_mm);
      if (x && y && y-x >= 2) return `Il est moins large pour la prise en main (${fr(x)} mm contre ${fr(y)} mm).`;
    }
    if (p === "longevite") {
      const x = securityDeadline(next.model.support,today), y = securityDeadline(base.model.support,today);
      if (x.dateLabel && y.dateLabel && !x.atLeast && !y.atLeast && x.monthsLeft !== null && y.monthsLeft !== null && x.monthsLeft-y.monthsLeft >= 12)
        return `Le suivi de sécurité est prolongé de ${x.monthsLeft - y.monthsLeft} mois.`;
    }
  }
  return null;
}
