import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const source = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

describe("Titre stable du questionnaire", () => {
  const page = source("app/trouver/page.tsx");
  const quiz = source("components/Quiz.tsx");
  it("rend un H1 de page et un titre de recherche stables hors du composant hydraté", () => {
    expect(page).toContain('absolute: "Trouver un smartphone selon mon budget | GuidePhone"');
    expect(page.match(/<h1\b/g)).toHaveLength(1);
    expect(page).toContain('>Trouve le smartphone adapté à ton budget</h1>');
    expect(page.indexOf("</h1>")).toBeLessThan(page.indexOf("<Quiz initial="));
    expect(page).toContain('canonical: "/trouver"');
  });
  it("conserve un titre de question focalisable et la hiérarchie des sous-questions", () => {
    expect(quiz).not.toMatch(/<h1\b/);
    expect(quiz.match(/<h2 ref=\{heading\} tabIndex=\{-1\}/g)).toHaveLength(2);
    expect(quiz).toContain('<h3 id="pj-quick-format-title"');
    expect(quiz).toContain("heading.current.focus({ preventScroll: true })");
    expect(quiz).toContain("if (!hydrated)");
  });
  it("garde les liens directs et les titres de l’accueil et du guide", () => {
    const home = source("app/page.tsx"), guide = source("app/meilleurs-smartphones/page.tsx");
    expect(home.match(/<h1\b/g)).toHaveLength(1);
    expect(home).toMatch(/<h1\b[^>]*><span className="gp-home-desktop-title">Trouve le smartphone qui te correspond\.<\/span><span className="gp-home-mobile-title">Trouve ton smartphone\.<\/span><\/h1>/);
    const harmony = source("app/harmony.css");
    expect(harmony).toMatch(/\.gp-home-mobile-title\s*,\s*\.gp-mobile-brand-menu\s*\{\s*display:\s*none/);
    expect(harmony).toMatch(/\.gp-home-desktop-title\s*\{\s*display:\s*none/);
    expect(harmony).toMatch(/\.gp-home-mobile-title\s*\{\s*display:\s*inline/);
    expect(home).toContain('Choisir devient simple.</p>');
    expect(home).toContain('Compare les smartphones selon ton budget et tes priorités.');
    expect(home).toContain('catalogue-super-saf.webp');
    expect(home).not.toContain('range-pics');
    expect(home).toMatch(/<Link href="\/trouver"[^>]*>Lance le questionnaire<\/Link>/);
    expect(guide).toContain('absolute: "Meilleurs smartphones par budget | GuidePhone"');
    expect(guide).toMatch(/<Link href="\/trouver"[^>]*>Trouver un smartphone selon mon budget et mes priorités<\/Link>/);
  });
});
