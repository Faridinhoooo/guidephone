import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generationGuide } from "../src/lib/generationGuide";
import { approvedReview } from "../src/lib/approvedReviews";

const old = "apple-iphone-17-pro", next = "apple-iphone-18-pro";
const source = (p: string) => readFileSync(p, "utf8");

describe("Dossier éditorial entre générations", () => {
  it("sélectionne uniquement la paire relue, dans les deux ordres", () => {
    const g = generationGuide(old, next)!;
    expect(g).toBeTruthy();
    expect(generationGuide(next, old)).toBe(g);
    expect(g.olderId).toBe(old);
    expect(g.newerId).toBe(next);
    for (const [a,b] of [[old,old],[old,"apple-iphone-18-pro-max"],[old,"apple-iphone-16-pro"],[next,"samsung-galaxy-s26-ultra"],["redmi-17-5g","redmi-note-17-5g"],["samsung-galaxy-a15","samsung-galaxy-a16-5g"]]) expect(generationGuide(a,b)).toBeNull();
  });
  it("expose les changements, les acquis, les limites et le conseil sans prix inventé", () => {
    const g = generationGuide(old,next)!;
    expect(g.changes.join(" ")).toMatch(/f\/1,48.*A20 Pro.*2 To/u);
    expect(g.unchanged.join(" ")).toMatch(/6,3 pouces.*120 Hz.*4×/u);
    expect(g.limits.join(" ")).toContain("7 g de plus");
    expect(g.advice).toContain("garde-le");
    expect(g.advice).toContain("capacité et état identiques");
    expect(JSON.stringify(g)).not.toContain("€");
    expect(g.sources.map(s=>s.url)).toEqual(["https://support.apple.com/fr-fr/125090","https://www.apple.com/fr/iphone-18-pro/specs/","https://www.frandroid.com/test/3254233_test-iphone-18-pro","https://www.lesnumeriques.com/telephone-portable/apple-iphone-18-pro-p78845/test.html"]);
  });
  it("préserve le chemin canonique, le détail technique et le comparateur manuel", () => {
    const route = source("src/app/duel/[slug]/page.tsx");
    expect(route).toContain("permanentRedirect(`/duel/${canonical}`)");
    expect(route).toContain("generationIntro={guide ? <GenerationGuide guide={guide} /> : undefined}");
    const compare = source("src/components/CompareView.tsx");
    expect(compare).toContain("generationIntro ?? <Duel");
    expect(compare).toContain("<DiffTable names={names} rows={rows}");
    expect(source("src/app/comparer/page.tsx")).not.toContain("generationIntro");
  });
  it("restitue exactement la clause Xiaomi validée, sans modifier la suite", () => {
    expect(approvedReview("xiaomi-17t")?.summary).toBe("Le Xiaomi 17T intègre un zoom optique 5×, particulièrement intéressant pour la photo de voyage sans passer aux tarifs de l’Ultra. Il est équilibré mais pas imbattable en autonomie.");
  });
});
