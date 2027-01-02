import "server-only";
import { unstable_cache } from "next/cache";
import { get } from "node:https";
import { gunzipSync } from "node:zlib";
import { parseSimbyeDetailed, splitSimbyeCatalog, simbyeDestinationLinks, simbyeRetryAfter, type SimbyeReportedPlan, type SimbyeDestinationLink } from "./simbye";
import type { Provider } from "./esim";

const cacheSeconds = 43200;
// Défense supplémentaire en instance chaude contre un Retry-After long.
// Le cache de données Next conserve également les échecs pendant 12 h.
let blockedUntil = 0;
function signalBlock(status: number, retry: string | null) {
  const now = Date.now();
  if (status === 429 || status === 503) blockedUntil = Math.max(now + cacheSeconds * 1000, simbyeRetryAfter(retry, now));
  console.warn(`[Simbye] awin: HTTP ${status}; aucun nouvel essai immédiat`);
}

// URL Awin privée : jamais dans les journaux, les props client ni les messages d'erreur.
// Les échecs sont une valeur de cache, pas une exception réessayée par chaque visite.
const readFeed = unstable_cache(async (): Promise<Provider | null> => {
  const url = process.env.AWIN_SIMBYE_FEED_URL?.trim() ?? "";
  if (!/^https:\/\/ui\.awin\.com\/productdata-darwin-download\/publisher\/3184271\/[a-f0-9]+\/1\/feed\/F4502\.csv\.gz$/.test(url)) {
    console.warn("[Simbye] awin: configuration absente ou invalide");
    return null;
  }
  if (Date.now() < blockedUntil) return null;
  let content: Buffer;
  try {
    content = await new Promise<Buffer>((resolve, reject) => {
      const failed = () => reject(Error("lecture"));
      get(url, { signal: AbortSignal.timeout(25000) }, res => {
        if (res.statusCode !== 200) {
          const retry = res.headers["retry-after"];
          signalBlock(res.statusCode ?? 0, typeof retry === "string" ? retry : null);
          res.resume(); failed(); return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        res.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > 2_000_000) { failed(); res.destroy(); return; }
          chunks.push(chunk);
        });
        res.on("end", () => resolve(Buffer.concat(chunks)));
        res.on("error", failed);
      }).on("error", failed);
    });
  } catch {
    console.warn("[Simbye] awin: lecture du flux impossible");
    return null;
  }
  let provider: Provider;
  try {
    const parsed = parseSimbyeDetailed(gunzipSync(content, { maxOutputLength: 12_000_000 }).toString("utf8"), new Date().toISOString());
    provider = parsed.provider;
    console.info(`[Simbye] awin: ${JSON.stringify(parsed.stats)}`);
  } catch {
    console.warn("[Simbye] awin: format du flux invalide");
    return null;
  }
  if (!provider.plans.length) {
    console.warn("[Simbye] awin: zéro ligne valide");
    return null;
  }
  const split = splitSimbyeCatalog(provider, Date.now());
  console.info(`[Simbye] awin: ${provider.plans.length} lignes valides; ${split.exact.length} liens de variante exacts; ${split.reported.length} forfaits signalés sans lien de variante`);
  return provider;
}, ["simbye-fr-F4502-v5-awin-only"], { revalidate: cacheSeconds });

export async function simbyeCatalog(): Promise<{providers:Provider[];reportedPlans:SimbyeReportedPlan[];destinationLinks:Record<string,SimbyeDestinationLink>}> {
  const empty = { providers: [], reportedPlans: [], destinationLinks: {} };
  try {
    const source = await readFeed();
    if (!source) return empty;
    const now = Date.now();
    const split = splitSimbyeCatalog(source, now);
    // Le flux français Awin est la seule intégration officielle fournie par Simbye.
    // Aucun appel au catalogue Shopify, ni déduction de variante à partir d'un SKU.
    return {
      providers: [{ ...source, plans: split.exact }],
      reportedPlans: split.reported,
      destinationLinks: simbyeDestinationLinks(source, now),
    };
  } catch {
    console.warn("[Simbye] cache: catalogue temporairement indisponible");
    return empty;
  }
}
