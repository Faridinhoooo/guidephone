// Dossiers de génération relus, sélectionnés par paire exacte et jamais par proximité de nom.
// Aucun effet sur les scores, les offres ou les comparaisons manuelles.
export type GenerationGuideData = {
  olderId: string;
  newerId: string;
  changes: readonly string[];
  unchanged: readonly string[];
  limits: readonly string[];
  advice: string;
  sources: readonly { label: string; url: string }[];
};

const guides: readonly GenerationGuideData[] = [{
  olderId: "apple-iphone-17-pro",
  newerId: "apple-iphone-18-pro",
  changes: [
    "Photo de nuit : l’objectif principal s’ouvre davantage (f/1,48 contre f/1,78). Le test de Frandroid relève des images nocturnes moins bruitées et des sujets en mouvement mieux figés.",
    "La puce A20 Pro remplace l’A19 Pro. L’autonomie progresse : Les Numériques mesure 28 h 32 en usage simulé, près de deux heures de plus que le 17 Pro.",
    "Pour les gros projets vidéo, une version 2 To existe désormais ; le modèle précédent s’arrête à 1 To.",
  ],
  unchanged: [
    "Le format reste identique : même écran OLED de 6,3 pouces à 120 Hz et mêmes dimensions.",
    "Le téléobjectif optique 4× et l’ultra grand-angle de 48 Mpx sont reconduits. La 4K à 120 i/s sur le capteur principal était déjà possible sur le 17 Pro.",
  ],
  limits: [
    "Le 18 Pro pèse 211 g, soit 7 g de plus. Le très long zoom n’est pas transformé par cette génération.",
    "L’ouverture variable n’améliore pas tous les clichés : son intérêt se ressent surtout en faible lumière ou sur certaines photos de groupe. En usage courant, la différence de rapidité reste peu perceptible.",
  ],
  advice: "Si tu as déjà un iPhone 17 Pro et qu’il te satisfait, garde-le. Le 18 Pro devient intéressant si tu photographies souvent de nuit, manques d’autonomie ou as besoin de 2 To. Pour un nouvel achat, compare les offres à capacité et état identiques : ne paie davantage que si ces nouveautés te sont réellement utiles.",
  sources: [
    { label: "Apple – iPhone 17 Pro", url: "https://support.apple.com/fr-fr/125090" },
    { label: "Apple – iPhone 18 Pro", url: "https://www.apple.com/fr/iphone-18-pro/specs/" },
    { label: "Frandroid – test iPhone 18 Pro", url: "https://www.frandroid.com/test/3254233_test-iphone-18-pro" },
    { label: "Les Numériques – test iPhone 18 Pro", url: "https://www.lesnumeriques.com/telephone-portable/apple-iphone-18-pro-p78845/test.html" },
  ],
}];

export function generationGuide(a: string, b: string): GenerationGuideData | null {
  return guides.find(g => (g.olderId === a && g.newerId === b) || (g.olderId === b && g.newerId === a)) ?? null;
}
