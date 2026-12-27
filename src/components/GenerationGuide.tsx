import type { GenerationGuideData } from "@/lib/generationGuide";

/** Une lecture courte des changements, à la place du duel entre deux générations relues. */
export function GenerationGuide({ guide }: { guide: GenerationGuideData }) {
  const sections = [
    { title: "Les nouveautés utiles", items: guide.changes },
    { title: "Ce qui ne change pas", items: guide.unchanged },
    { title: "Les limites à connaître", items: guide.limits },
  ];
  return <section aria-label="Évolution entre générations" className="mt-6 grid gap-3">
    <div className="grid gap-3 lg:grid-cols-3">
      {sections.map(({ title, items }) => <section key={title} className="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5">
        <h2 className="display text-xl leading-tight">{title}</h2>
        <ul className="list-disc pl-5 mt-3 space-y-2 text-sm leading-relaxed">
          {items.map(item => <li key={item}>{item}</li>)}
        </ul>
      </section>)}
    </div>
    <section className="rounded-2xl border border-line bg-panel-2 p-4 sm:p-5">
      <h2 className="display text-xl">L’avis GuidePhone : faut-il changer ?</h2>
      <p className="mt-2 leading-relaxed">{guide.advice}</p>
      <details className="mt-3 text-sm text-muted">
        <summary className="cursor-pointer min-h-11 py-2 font-semibold">Sources et tests</summary>
        <ul className="grid gap-1 mt-1">
          {guide.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 underline">{source.label}<span className="sr-only"> (nouvel onglet)</span></a></li>)}
        </ul>
      </details>
    </section>
  </section>;
}
