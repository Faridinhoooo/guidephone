import "server-only";
// Modèles publiés, réduits à ce qu'utilisent les alternatives et les duels (mis en cache 10 minutes).
import { catalogCardPrices, primaryCatalogPrice } from "./catalog-price";
import { catalogSummaries } from "./queries";
import type { AltCandidate } from "./insights";
import { launchPosition } from "./phonePresentation";
import { approvedReview } from "./approvedReviews";

let cache: { at: number; pool: AltCandidate[] } | null = null;

export function altPool(): AltCandidate[] {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.pool;
  const pool = catalogSummaries().map((m) => {
    const priceOffer = primaryCatalogPrice(catalogCardPrices(m));
    return {
    id: m.id, name: m.name, os: m.os, form_factor: m.form_factor, release_date: m.release_date,
    launchTier: launchPosition(m.id, m.release_date, approvedReview(m.id)?.summary).tier,
    // Plus bas prix relevé, neuf ou reconditionné (le même chiffre que « dès … » au catalogue).
    price: priceOffer?.amount ?? null, priceOffer, specs: m.specs,
    };
  });
  cache = { at: Date.now(), pool };
  return pool;
}
