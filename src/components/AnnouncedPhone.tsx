/** Fiche constructeur internationale, hors données des variantes et du moteur de classement.
 * À retirer au profit des fiches officielles France lors du lancement confirmé. */
export const HONOR_MAGIC9_ANNOUNCED_ID = "honor-magic9-pro-max";
export const HONOR_MAGIC9_LAUNCH = "14 janvier 2027 à 10 h";
const official = "https://www.honor.com/ie/phones/honor-magic9-pro-max/spec/";
const france = "https://www.honor.com/fr/notices/notice-055/";
const global = "https://www.honor.com/global/news/honor-magic9-launch-global/";
const chinese = "https://www.honor.com/cn/phones/honor-magic9-pro-max/spec/";

const details = [
  ["Écran", "OLED LTPO 6,8 pouces · 2 868 × 1 320 pixels · pic de 10 000 nits annoncé"],
  ["Processeur", "Snapdragon 8 Elite Extreme Gen 6 · MagicOS 11 (Android 17)"],
  ["Photo arrière", "200 Mpx principal f/1,57 (OIS) · 50 Mpx ultra grand-angle f/2 · 200 Mpx téléobjectif f/2,6 (OIS, zoom optique 3,5x)"],
  ["Caméra avant", "55 Mpx f/2 · capteur de profondeur 3D"],
  ["Vidéo", "Jusqu’à 4K à 120 i/s · mode ARRI Cinema, LogC3 10 bits (modes compatibles)"],
  ["Recharge", "100 W filaire · 80 W sans fil"],
  ["Résistance à l’eau", "IP68, IP69 et IP69K annoncés"],
  ["Batterie", "8 000 mAh annoncés à l’international ; version chinoise : 8 800 mAh. Capacité française non confirmée par le constructeur."],
] as const;

export function AnnouncedPhone({ withOppo = false }: { withOppo?: boolean }) {
  const compare = [
    ["Écran", "6,8″ OLED LTPO · 2 868 × 1 320", "6,78″ OLED LTPO · 144 Hz · 2 772 × 1 272"],
    ["Photo", "200 + 50 + 200 Mpx (grand-angle, ultra grand-angle, télé)", "200 + 200 + 200 Mpx · 24 / 13 / 70 mm"],
    ["Zoom optique", "3,5x", "3x"],
    ["Vidéo", "4K jusqu’à 120 i/s · ARRI Cinema, LogC3", "4K jusqu’à 120 i/s · 8K30 · Dolby Vision, O-Log2, Open Gate"],
    ["Recharge", "100 W / 80 W (filaire / sans fil)", "80 W / 50 W (filaire / sans fil)"],
    ["Batterie", "8 000 mAh (international) · France non confirmée", "7 150 mAh (France)"],
  ] as const;
  return <section className="pj-card pj-editorial mt-6 p-5 sm:p-7 space-y-3 scroll-mt-24" id="caracteristiques" aria-labelledby="announced-magic9">
    <h2 id="announced-magic9" className="display text-2xl">HONOR Magic9 Pro Max · présentation avant lancement</h2>
    <p><strong>Ventes en France annoncées le {HONOR_MAGIC9_LAUNCH}.</strong> Le tarif, la disponibilité effective et les caractéristiques propres à la version française ne sont pas encore confirmés.</p>
    <p className="text-sm text-muted">Caractéristiques annoncées par HONOR pour le modèle international. Elles ne constituent ni un test indépendant ni une fiche technique France.</p>
    {!withOppo && <dl className="pj-editorial-sections">
      {details.map(([label, text])=><div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
    </dl>}
    {withOppo && <div className="rounded-xl bg-panel-2 p-3 space-y-2">
      <h3 className="font-semibold">Face à l’OPPO Find X10 Pro Max</h3>
      <table className="w-full table-fixed text-left text-xs sm:text-sm break-words border-collapse">
        <thead><tr className="border-b border-line"><th scope="col" className="py-2 w-1/4">Critère</th><th scope="col" className="px-1 py-2">HONOR <span className="block font-normal text-muted">International</span></th><th scope="col" className="px-1 py-2">OPPO <span className="block font-normal text-muted">France</span></th></tr></thead>
        <tbody>{compare.map(([label, honor, oppo])=><tr key={label} className="border-b border-line align-top"><th scope="row" className="py-2 pr-1">{label}</th><td className="px-1 py-2">{honor}</td><td className="px-1 py-2">{oppo}</td></tr>)}</tbody>
      </table>
      <p>Le HONOR mise sur un téléobjectif 3,5x et le mode cinéma ARRI. L’OPPO possède trois modules photo de 200 Mpx, un zoom optique 3x, les profils O-Log2 et la capture Open Gate. Les essais de l’OPPO montrent un rendu naturel de jour ; sa stabilisation électronique est désactivée en Open Gate.</p>
      <p>Des essais internationaux du HONOR sont déjà disponibles, mais pas de duel indépendant entre les variantes françaises. Impossible de départager honnêtement les deux en photo, vidéo ou autonomie à ce stade.</p>
      <p className="text-sm"><a className="underline" href="https://www.frandroid.com/marques/oppo/3272891_test-oppo-find-x10-pro-max">Essai OPPO · Frandroid</a> · <a className="underline" href="https://www.oppo.com/fr/smartphones/series-find-x/find-x10-pro-max/specs/">Fiche OPPO France</a></p>
    </div>}
    <p className="text-xs text-muted">Informations vérifiées le 27 décembre 2026. La fiche définitive sera actualisée après confirmation de la variante française.</p>
    <ul className="flex flex-wrap gap-x-4 text-sm">
      {[[france,"Date de lancement · HONOR France"],[official,"Caractéristiques · HONOR international"],[global,"Annonce HONOR"],[chinese,"Variante chinoise"],["https://www.phonearena.com/reviews/honor-magic-9-pro-max-review_id8097","Essai international · PhoneArena"],["https://www.digitalcameraworld.com/tech/android-phones/honor-magic-9-pro-max-review","Essai international · Digital Camera World"]].map(([url,label])=><li key={url}><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={url}>{label}</a></li>)}
    </ul>
  </section>;
}
