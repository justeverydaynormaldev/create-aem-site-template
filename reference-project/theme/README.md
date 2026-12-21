# Reference Site Theme

Première tranche de skin neutre du contrat Core Components 2.33.0, sans backend ni réimplémentation des comportements Core. Ce Theme frontend autonome utilise Node.js 22.12+, npm 10.9.4, Vite et Site Theme Builder 6.0.1. Les commandes se lancent depuis ce dossier :

```sh
npm ci
npm run typecheck
npm run build
npm run watch
```

Le build produit les entrées CSS et JS utilisées par le Site Template dans `dist/`; la tranche actuelle ne livre que ces deux entrées. Vite inline les assets de bibliothèque par défaut. Pour une ressource qui doit être écrite comme fichier, utiliser le suffixe `?no-inline` et ajouter explicitement sa source à la sélection de packaging. Le JS est un point d'entrée sans comportement custom.

Les tokens primitifs sont dans `src/tokens/_primitives.scss`, les rôles et modes clair/sombre dans `_semantic.scss`, et les contextes de page et de section dans `_context.scss`. Le markup et les classes de décoration Core sont les hooks de style. Ne pas modifier les Style IDs ni le contenu JCR pour changer le skin.

Le mode D3 ADAPT conserve le build et le watch Vite offline. L'inspection source-level de Site Theme Builder 6.0.1 a relevé trois risques dans son proxy : TLS désactivé, binding loopback non explicite et transfert des requêtes non substituées. Ces risques n'ont pas été testés par exposition réseau. La CLI proxy/live Adobe n'est pas activée; ne pas lancer ni remplacer le proxy. `.env.example` est un exemple, pas un mode live fonctionnel. Une compilation, une fixture ou une inspection visuelle offline ne constitue pas un test réseau ou une preuve de fonctionnement AEM runtime. L'activation sécurisée et la qualification runtime sont différées et suivies séparément par le mainteneur; elles ne sont pas incluses dans ce Theme autonome.
