import "./quiz-design.css";
import type { Metadata } from "next";
import { Quiz } from "@/components/Quiz";
import { parseAnswers } from "@/lib/answers";
import { parseBudget } from "@/lib/money";
import { brands } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Trouver un smartphone selon mon budget | GuidePhone" }, description: "Indique ton budget, tes priorités et tes préférences en 3 questions, ou affine tes critères dans le parcours complet. GuidePhone te propose jusqu’à 3 smartphones et explique pourquoi.", alternates: { canonical: "/trouver" } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const full = sp.etat ? parseAnswers(sp) : null; // retour depuis les résultats : toutes les réponses sont reprises
  const raw = Array.isArray(sp.budget) ? sp.budget[0] : sp.budget;
  const parsed = parseBudget(raw);
  const initial = full ?? (parsed.ok ? { budget: parsed.value } : {});
  return (
    <div className="gp-quiz-page">
      <section aria-labelledby="trouver-titre" className="mx-auto max-w-3xl px-4 sm:px-6 pt-4 sm:pt-6">
        <h1 id="trouver-titre" className="gp-quiz-page-title">Trouve le smartphone adapté à ton budget</h1>
        <p className="gp-quiz-intro-copy text-sm text-muted mt-2">Indique ton budget et tes priorités : trois questions suffisent pour obtenir jusqu’à trois recommandations, ou tu peux affiner tes critères avec le parcours complet.</p>
      </section>
      <Quiz initial={initial} budgetRaw={!parsed.ok && raw ? raw : undefined} brands={brands().map((b) => ({ id: b.id, name: b.name }))} />
    </div>
  );
}
