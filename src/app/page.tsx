import { SIMBYE_CODE } from "@/lib/esim";
import { IconNext } from "@/components/Icons";
import { catalogPrice, inPriceBand } from "@/lib/catalog-price";
import {Drops} from "@/components/Market";
import Link from "next/link";
import type { Metadata } from "next";
import { siteUrl } from "@/lib/site-config";
import { BudgetForm } from "@/components/BudgetForm";
import { HomeCompare } from "@/components/HomeCompare";
import { VoiceSearch } from "@/components/VoiceSearch";
import { FrenchFlag } from "@/components/Logo";
import { brandAliases, brands, catalogSummaries, lastUpdate, type ModelSummary } from "@/lib/queries";
import { dateTimeFr, euros } from "@/lib/format";
import { GUIDE_RANGES } from "@/lib/budget-guide";

// Accueil GUIDEPHONE. Toutes les valeurs viennent du catalogue publié et des offres réellement relevées.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Trois catégories calculées à partir des prix réellement relevés (aucun prix ni modèle ajouté). Les guides par budget
// gardent leurs pages dédiées ; chaque catégorie renvoie au catalogue filtré avec exactement les mêmes bornes.
const RANGES = [
  { key: "essentiel", label: "L'essentiel", hint: "Jusqu'à 400 €", min: 0, max: 400, href: "/catalogue?max=400&tri=prix" },
  { key: "equilibre", label: "L'équilibre", hint: "Plus de 400 € et jusqu’à 800 €", min: 400, max: 800, href: "/catalogue?min=400&max=800&tri=prix" },
  { key: "premium", label: "Le premium", hint: "Au-dessus de 800 €", min: 800, max: Infinity, href: "/catalogue?min=800&tri=prix" },
];
const lowest = (m: ModelSummary) => catalogPrice(m);

export default function Home() {
  const updated = lastUpdate();
  const all = catalogSummaries();
  const priced = all.filter((m) => Number.isFinite(lowest(m)));
  const allBrands = brands();

  const ranges = RANGES.map((r) => ({ ...r, count: priced.filter((m) => inPriceBand(lowest(m), r.min, r.max)).length }));

  const count = new Map<string, number>();
  for (const m of all) count.set(m.brand_id, (count.get(m.brand_id) ?? 0) + 1);
  const brandTiles = allBrands
    .map((b) => ({ ...b, n: count.get(b.id) ?? 0, from: Math.min(...all.filter((m) => m.brand_id === b.id).map(lowest)) }))
    .filter((b) => b.n > 0)
    .sort((a, b) => b.n - a.n);

  const website = { "@context": "https://schema.org", "@type": "WebSite", name: "GuidePhone", url: `${siteUrl()}/`, inLanguage: "fr-FR" };

  return (
    <div className="home overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }} />

      {/* Photo fournie et autorisée par l'éditeur ; crédit conservé. */}
      <section className="gp-harmony-hero" aria-labelledby="gp-home-title">
        <figure className="gp-harmony-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/catalogue-super-saf.webp" alt="Smartphones de différentes marques et couleurs, disposés en mosaïque" width={1600} height={1600} fetchPriority="high" decoding="async" />
          <figcaption>Photo : <a href="https://www.supersaf.com/" target="_blank" rel="noopener noreferrer">SuperSaf</a></figcaption>
        </figure>
        <div className="gp-harmony-inner">
          <div className="gp-harmony-intro">
            <h1 id="gp-home-title" className="display"><span className="gp-home-desktop-title">Trouve le smartphone qui te correspond.</span><span className="gp-home-mobile-title">Trouve ton smartphone.</span></h1>
            <p className="gp-harmony-slogan">Choisir devient simple.</p>
            <p className="gp-harmony-description">Compare les smartphones selon ton budget et tes priorités. Quelques questions pour trouver les modèles adaptés à toi.</p>
            <p className="gp-harmony-assurance"><span>✓ Gratuit</span><span>✓ Sans inscription</span><span>✓ Avis sourcés</span></p>
          </div>
          <div className="gp-harmony-budget">
            <BudgetForm defaultValue={400} />
            <p className="gp-harmony-method"> <Link href="/trouver" className="underline underline-offset-4">Lance le questionnaire</Link> · <Link href="/classement" className="underline underline-offset-4">Notre méthode</Link></p>
          </div>
        </div>
      </section>

      <section className="gp-harmony-access" id="catalogue-decouverte" aria-labelledby="titre-catalogue-decouverte">
        <div className="gp-harmony-access-heading">
          <p>Tu sais déjà ce que tu cherches ?</p>
          <h2 id="titre-catalogue-decouverte" className="display text-3xl sm:text-4xl">Va droit au but.</h2>
        </div>
        <div className="gp-harmony-access-grid">
          <article className="gp-harmony-access-card">
            <h3 className="display text-2xl">Explorer le catalogue</h3>
            <p>Recherche un modèle ou une marque, filtre par prix et compare les smartphones.</p>
            <form action="/catalogue" method="get" className="gp-harmony-search">
              <label htmlFor="catalogue-recherche" className="sr-only">Rechercher un modèle</label>
              <input id="catalogue-recherche" name="q" type="search" placeholder="Ex. Pixel 9" />
              <button type="submit" className="btn btn-primary">Rechercher</button>
            </form>

            <nav className="gp-home-brand-shortcuts" aria-label="Tes marques préférées">
              <p>Explore tes marques préférées</p>
              <ul>
                {["apple", "samsung", "google", "honor", "xiaomi"].map(id => allBrands.find(b => b.id === id)).filter(b => b !== undefined).map(b => (
                  <li key={b.id}><Link href={`/catalogue?marque=${b.id}`}>{b.name}</Link></li>
                ))}
              </ul>
            </nav>
            <details className="gp-mobile-brand-menu">
              <summary>Explorer par marque <span aria-hidden="true"><IconNext /></span></summary>
              <ul>
                {brandTiles.map(b => (
                  <li key={b.id}><Link href={`/catalogue?marque=${b.id}`}><span>{b.name}</span><span className="gp-mobile-brand-count">{b.n}<span className="sr-only"> modèle{b.n > 1 ? "s" : ""}</span></span></Link></li>
                ))}
              </ul>
            </details>
            <Link href="/catalogue" className="gp-harmony-link">Voir tout le catalogue <IconNext /></Link>
          </article>
          <article className="gp-harmony-access-card">
            <h3 className="display text-2xl">Tu hésites à changer ?</h3>
            <p>Compare ton téléphone actuel avec celui qui te fait envie.</p>
            <HomeCompare />
          </article>
        </div>
        <div className="gp-harmony-voice"><VoiceSearch brands={brandAliases()} /></div>
      </section>

      <aside aria-label="Offre partenaire Simbye" className="flex justify-center px-4 pt-4 sm:pt-5">
        <Link href="/esim#conditions-simbye" className="simbye-promo">
          <strong className="simbye-promo-discount">−15 %</strong>
          <span>
            <span className="simbye-promo-label">Simbye · Partenaire affilié</span>
            <span className="block font-semibold">eSIM de voyage · Code <strong>{SIMBYE_CODE}</strong></span>
          </span>
          <span aria-hidden="true" className="simbye-promo-arrow"><IconNext /></span>
        </Link>
      </aside>
      <Drops models={all}/>
      <section aria-label="Mise à jour des données">
        {updated && (
          <p className="border-t border-line py-3 text-xs sm:text-sm text-muted flex flex-wrap items-center justify-center gap-2 text-center px-4">
            <span className="live" aria-hidden /> Dernière mise à jour des données : {dateTimeFr(updated)} ·{" "}
            <Link href="/couverture" className="underline underline-offset-2 hover:text-text">sources et disponibilité des prix</Link>
          </p>
        )}
      </section>

      {/* ——— Trois catégories ——— */}
      <section aria-labelledby="gammes" className="pj-band mx-auto max-w-6xl px-5 sm:px-8 pt-16 sm:pt-24 pb-16 sm:pb-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="gammes" className="display text-4xl sm:text-6xl mt-2">Par gamme de prix</h2>
          </div>
          <Link href="/meilleurs-smartphones" className="link-arrow">Tous les guides par budget</Link>
        </div>
        <ul className="grid md:grid-cols-3 gap-4 mt-8">
          {ranges.map((r) => (
            <li key={r.key} data-range={r.key} className="pj-reveal">
              <Link href={r.count ? r.href : "/catalogue"} aria-labelledby={`range-title-${r.key} range-budget-${r.key}`} aria-describedby={`range-count-${r.key}`} className="pj-card gp-retail-range gp-harmony-range-card group flex flex-col h-full overflow-hidden p-6">

                <h3 id={`range-title-${r.key}`} className="display gp-harmony-range-title">{r.label}</h3>
                <p id={`range-budget-${r.key}`} className="gp-harmony-range-budget">{r.hint}</p>
                <p className="gp-harmony-range-copy">{r.key === "essentiel" ? "Le quotidien, sans dépasser ton budget." : r.key === "equilibre" ? "Un compromis entre équipement et prix." : "Les modèles haut de gamme."}</p>
                <p id={`range-count-${r.key}`} className="gp-harmony-range-count">{r.count ? r.count + (r.count === 1 ? " modèle avec prix" : " modèles avec prix") : "Prix à vérifier"}</p>
                <span aria-hidden="true" className="gp-harmony-range-chevron"><IconNext /></span>
              </Link>
            </li>
          ))}
        </ul>
        <nav aria-label="Sélections par tranche" className="flex flex-wrap items-center justify-center gap-2 mt-6">
          {GUIDE_RANGES.map((r) => (
            <Link key={r.slug} href={`/meilleurs-smartphones/${r.slug}`} className="home-pill min-h-[44px] inline-flex items-center px-4 py-2 text-sm">Smartphones {r.label} <span aria-hidden className="ml-1"><IconNext /></span></Link>
          ))}
        </nav>
      </section>

      {/* ——— Méthode ——— */}
      <section aria-labelledby="comment" className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="pj-home-method rounded-2xl border border-line bg-panel p-5 sm:p-7">
          <div className="min-w-0">
            <h2 id="comment" className="display text-xl sm:text-2xl">Des choix indépendants</h2>
            <p className="mt-2 text-sm sm:text-base text-muted">On compare les offres selon ton budget et tes priorités. Aucun vendeur ne paie pour être mieux placé.</p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            <Link className="min-h-11 inline-flex items-center gap-1 underline underline-offset-4" href="/couverture">Sources et dates des prix <IconNext /></Link>
            <Link className="min-h-11 inline-flex items-center gap-1 underline underline-offset-4" href="/classement">Méthode de classement <IconNext /></Link>
          </div>
        </div>
      </section>

      {/* ——— Par marque ——— */}
      <section aria-labelledby="marques" className="gp-home-brands-all pj-band mt-10 sm:mt-16 mx-auto max-w-6xl px-5 sm:px-8 pt-10 sm:pt-16 pb-10 sm:pb-16">
        <h2 id="marques" className="display text-4xl sm:text-6xl mt-2">Explorer les {brandTiles.length} marques</h2>
        {/* Smartphone : grille de rangées uniformes. */}
        <ul className="grid grid-cols-2 gap-3 mt-8 sm:hidden">
          {brandTiles.map((b, i) => (
            <li key={b.id} className={`min-w-0 ${i === brandTiles.length - 1 && brandTiles.length % 2 ? "col-span-2" : ""}`}>
              <Link href={`/catalogue?marque=${b.id}`} className="home-pill h-full flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="font-semibold truncate">{b.name}</span>
                <span className="text-sm text-muted tabular-nums shrink-0">{b.n}<span className="sr-only"> modèle{b.n > 1 ? "s" : ""}</span></span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 sm:hidden">
          <Link href="/catalogue" className="btn btn-primary w-full">Voir tout le catalogue <IconNext /></Link>
        </div>
        {/* Tablette : trois colonnes ; ordinateur : cinq colonnes, avec des cartes équilibrées. */}
        <ul className="hidden sm:grid sm:grid-cols-3 lg:grid-cols-5 gap-2.5 mt-8">
          {brandTiles.map((b) => (
            <li key={b.id} className="min-w-0">
              <Link href={`/catalogue?marque=${b.id}`} className="home-pill flex h-full w-full flex-col items-center justify-center gap-1 px-3 py-3 text-center">
                <span className="font-semibold">{b.name}</span>
                <span className="text-xs text-muted tabular-nums">{b.n}{Number.isFinite(b.from) && <> · dès {euros(b.from)}</>}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ——— Appel final ——— */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-16 sm:pt-24 pb-4 text-center">
        <h2 className="display text-4xl sm:text-6xl">Quels sont tes critères ?</h2>
        <p className="text-muted mt-4 text-lg max-w-xl mx-auto">Sans inscription, sans cookie publicitaire, sans vendeur qui paie pour passer devant.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-8">
          <Link href="/trouver" className="btn btn-primary">Trouver mon smartphone</Link>
          <Link href="/comparer" className="btn btn-ghost">Comparer des modèles</Link>
        </div>
        <p className="mt-10 inline-flex items-center gap-2 text-xs text-muted"><FrenchFlag height={10} /> Conçu en France, pour le marché français</p>
      </section>
    </div>
  );
}
