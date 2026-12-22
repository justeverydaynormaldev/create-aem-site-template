# create-aem-site-template

> **Prototype en développement.** Repository Foundation v0.0.1 achevée; Site Foundation : acceptation source-level approuvée ([dossier d'acceptation](docs/evidence/site-foundation-source-acceptance.md)); validations package-level et runtime différées. Theme & Packaging : première tranche native ([guide du Reference Project](reference-project/docs/native-vertical-slice.md)); acceptation intégrale G1/G2/G3 et runtime AEM différés. L'initializer privé et son tarball local sont validés offline ([G6 — Final Acceptance Review — ACCEPT](docs/evidence/npm-initializer-g6d.md)), sans publication; matrice E2E complète et runtime AEM restent à valider. Le repository existant a été renommé en `create-aem-site-template`, sans recréation.

NPM Project Initializer déterministe pour créer des projets autonomes de Site Templates et Site Themes natifs AEM, prêts à personnaliser, builder et livrer. **AEM Native First · GitHub Native First · AI-ready, not AI-driven.**

## Vision

Le produit est le projet généré : structure, conventions, outils et quality gates intégrés. L'initializer intervient uniquement à l'initialisation. Le projet généré ne dépend ni de l'initializer ni d'un orchestrateur central pour évoluer.

Le Standard Site Template Adobe est une référence d'architecture, jamais une dépendance, un fork ou une source à télécharger au build. Notre implémentation est originale; les contrats des builders Adobe et les Core Components natifs restent la cible. Aucun design de marque imposé, aucune génération de design par IA.

L'évolution privilégie la valeur de l'existant : réutiliser, refactorer, simplifier et retirer les vestiges sans reconstruire inutilement. La première cible est un parcours fonctionnel de bout en bout hors AEM, puis la validation de la couverture du prototype et du runtime autorisé.

[Vision](docs/vision.md) · [Roadmap et jalons](docs/roadmap.md) · [Reference Project](docs/reference-project.md) · [D7 — NPM Initializer](docs/adr/0003-npm-initializer.md) · [Gouvernance GitHub](docs/github.md) · [Checklist de provisioning](docs/provisioning.md).

L'interface CLI privée, son contrat JSON et la preuve du tarball local sont décrits dans le [guide de l'initializer](docs/initializer-cli.md) et son [dossier G6-D](docs/evidence/npm-initializer-g6d.md).

## Validation actuelle

```bash
python3 scripts/check_foundation.py
python3 -m unittest discover -s tests
cd reference-project
npm ci
npm run validate:site
npm test
cd ../initializer
npm ci
npm test
```

Ces commandes valident les fondations et les contrats source-level disponibles. Pour le Lab et le ZIP Adobe de la slice Starter EN/FR, voir le [guide](reference-project/docs/native-vertical-slice.md). Aucune validation runtime AEM.

## Maturité et distribution

La cible `v0.1.0-beta.1` est un prototype validé offline; `v0.1.0` désignera un prototype fonctionnel stable dans son périmètre effectivement validé sur AEM, sans promesse de certification Adobe, de support ou de maturité Production-ready.

Le repository reste privé jusqu'à une Public Readiness Review concluante et une autorisation explicite. Visibilité publique, release GitHub, distribution npm et déploiement AEM sont des décisions distinctes. Licence et droits de redistribution à valider avant exposition publique. Voir la [roadmap](docs/roadmap.md).
