# Garde de cohérence des parcours
Exécuter `npm test -- tests/coherence-parcours.test.ts tests/priority-display.test.ts tests/prix-dates.test.ts tests/coherence-syntheses.test.ts`.

Le test est automatiquement inclus par le CI existant (`npm test`). Il n'accède à aucun marchand, ne modifie aucun fichier de données et ne propose aucune correction automatique. Douze URL de questionnaire représentatives sont rejouées sur l'instantané du 19 décembre (282 modèles et offres réelles/reconstituées), avec date figée. Les vérifications inspectent les choix effectivement retournés : plafond au centime, état, capacité, OS, marque, format, gamme explicite, exigences techniques, statut/prix exact de la variante ; distinction offre vérifiée/frais inconnus/relevé daté et conservation des liens presse. Les cas synthétiques tarifaires et sources divergentes sont déjà couverts par les autres suites indiquées.

Une anomalie donne le profil et l'identifiant du modèle, de la variante et de l'offre (quand concernés). Ne pas corriger le classement automatiquement à partir de cette garde. Un podium vide peut être légitime ; le témoin global vérifie seulement que la suite contient réellement des choix, pas que chaque profil doit avoir trois réponses.

**Limites** : simulation figée, pas de test du déploiement, pas d'attestation de prix disponibles actuellement, pas de certification de qualité éditoriale humaine. L'audit qualitatif avec de vrais experts et le contrôle HTTP public restent séparés.
