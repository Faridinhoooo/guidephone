import { HONOR_MAGIC9_ANNOUNCED_ID } from "@/components/AnnouncedPhone";
// Duel « X vs Y » : une page indexable par paire de modèles (adresse canonique dans l'ordre alphabétique),
// avec un résumé factuel en tête puis le tableau du comparateur.
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CompareView } from "@/components/CompareView";
import { duelSlug, parseDuel } from "@/lib/insights";
import { getModel } from "@/lib/queries";
import { generationGuide } from "@/lib/generationGuide";
import { GenerationGuide } from "@/components/GenerationGuide";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

function load(slug: string) {
  const ids = parseDuel(slug);
  if (!ids) return null;
  const [a, b] = ids.map((id) => getModel(id));
  return a && b ? { a, b } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const d = load(slug);
  if (!d) return { title: "Duel introuvable", robots: { index: false } };
  if ([d.a.id,d.b.id].includes(HONOR_MAGIC9_ANNOUNCED_ID)) return {
    title: `${d.a.name} ou ${d.b.name} : différences annoncées`,
    description: `${d.a.name} contre ${d.b.name} : caractéristiques disponibles, lancement France et premiers essais, sans verdict prématuré.`,
    alternates: { canonical: `/duel/${duelSlug(d.a.id, d.b.id)}` },
  };
  const guide = generationGuide(d.a.id, d.b.id);
  if (guide) return {
    title: `${d.a.name} et ${d.b.name} : qu’est-ce qui change ?`,
    description: `${d.a.name} et ${d.b.name} : nouveautés concrètes, équipement conservé, limites et conseils avant de changer de génération.`,
    alternates: { canonical: `/duel/${duelSlug(d.a.id, d.b.id)}` },
  };
  return {
    title: `${d.a.name} ou ${d.b.name} : lequel choisir ?`,
    description: `${d.a.name} contre ${d.b.name} : prix relevés en France, puce, écran, batterie, photo et durée des mises à jour, avec la source de chaque valeur.`,
    alternates: { canonical: `/duel/${duelSlug(d.a.id, d.b.id)}` },
  };
}

export default async function Page({ params }: Params) {
  const { slug } = await params;
  const d = load(slug);
  if (!d) notFound();
  const canonical = duelSlug(d.a.id, d.b.id);
  if (canonical !== slug) permanentRedirect(`/duel/${canonical}`);

  const guide = generationGuide(d.a.id, d.b.id);
  return <CompareView sp={{ ids: d.a.id + "," + d.b.id }}
    heading={guide ? `${d.a.name} et ${d.b.name} : qu’est-ce qui change ?` : d.a.name + " ou " + d.b.name + " ?"}
    generationIntro={guide ? <GenerationGuide guide={guide} /> : undefined} />;
}
