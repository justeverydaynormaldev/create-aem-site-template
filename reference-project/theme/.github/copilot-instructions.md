# Instructions Copilot — Theme autonome

Ce dossier constitue le projet frontend autonome. La source de vérité est ici : `src/`, `package.json`, `package-lock.json`, `tsconfig.json` et `vite.config.ts`. Aucun autre dépôt ou générateur n'est nécessaire.

## Commandes

Avec Node.js 22.12+ et npm 10.9.4 :

```sh
npm ci
npm run typecheck
npm run build
npm run watch
```

Le build et le watch utilisent Vite et restent offline. L'IA n'est requise ni à l'installation ni à la validation.

## Contrats et limites

- Adapter les tokens dans `src/tokens/` et les styles avec les hooks/classes Core existants dans `src/components/`.
- Respecter les comportements natifs Core Components; ne pas les réimplémenter et ne pas modifier les Style IDs ou le JCR.
- D3 ADAPT conserve Vite build/watch. Aucun proxy ou mode Live Development n'est activé; ne pas lancer ni ajouter de proxy.
- Une compilation réussie ou une vérification visuelle de fixture n'est pas une preuve de fonctionnement sur AEM. Aucun runtime AEM n'est fourni ici.
- Ne pas ajouter de credential, secret, accès AEM, publication ou déploiement. Copilot est facultatif et n'exécute aucune action externe sans demande explicite.
