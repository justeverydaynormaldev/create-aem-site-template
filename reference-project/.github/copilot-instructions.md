# Instructions Copilot — Reference Site

Ce dépôt est le projet de référence autonome du Site Template. Utiliser les contrats natifs présents dans `site/` et `manifests/` comme source de vérité; les documents locaux décrivent leur intention et leurs limites.

## Structure et références

- `site/src/main/content/jcr_root/` contient le contenu et les contrats AEM sérialisés.
- `manifests/` contient les catalogues et contrats vérifiables.
- `theme/` est un projet frontend autonome; ses instructions sont dans `theme/.github/`.
- `docs/native-vertical-slice.md`, `docs/delivery-integration-guide.md` et `README.md` documentent les workflows locaux.

Ne pas déduire un comportement AEM runtime depuis les fixtures, simulations, validateurs ou archives. Le Lab est une aide offline, pas AEM. La CLI proxy/live n'est pas activée; ne pas lancer ni ajouter de proxy.

## Commandes existantes

À la racine, avec les versions documentées dans `.nvmrc` et `package.json` :

```sh
npm ci
npm ci --prefix theme
npm run validate:site
npm test
npm --prefix theme run typecheck
npm run build:theme
npm run build
```

Le build produit et vérifie les archives locales. Il ne prouve pas l'import ou le fonctionnement sur AEM. Le Theme peut aussi être modifié et construit depuis `theme/` indépendamment.

## Changements

- Préserver les contrats Adobe natifs et les catalogues; consulter `site-foundation-contracts` avant toute modification structurelle.
- Skinner via les hooks et tokens existants, sans changer JCR ou Style IDs pour un besoin visuel; consulter `core-skinning-tokens`.
- Garder le packaging explicite et déterministe; ne pas élargir une allowlist par glob ou parcours arbitraire. Exécuter `npm run build` et consulter `packaging-qa`.
- Ne pas ajouter de dépendance IA, de secret, de publication, de déploiement ou de credential. Copilot est facultatif; toute action externe requiert une demande explicite.
