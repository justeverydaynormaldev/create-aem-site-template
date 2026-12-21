---
name: site-foundation-contracts
description: Vérifier et faire évoluer les contrats natifs du Site Foundation à partir des sources locales.
---

1. Lire `docs/native-vertical-slice.md` et les documents locaux reliés avant toute modification.
2. Examiner `manifests/site-foundation.json`, les catalogues concernés et les ressources correspondantes sous `site/src/main/content/jcr_root/`.
3. Préserver la structure et les contrats natifs Adobe; ne pas inventer de propriétés, comportements runtime ou preuve AEM.
4. Exécuter `npm run validate:site` et `npm test` à la racine quand le changement les concerne; rapporter les résultats observés.
5. Si un contrat existant ne couvre pas le besoin, exposer explicitement l'écart plutôt que d'ajouter un contournement implicite.
