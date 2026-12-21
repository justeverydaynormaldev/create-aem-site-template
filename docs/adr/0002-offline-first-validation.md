# ADR-0002 — D6 : Offline-first Development & Validation Strategy

Statut : orientation acceptée par le mainteneur le 14 décembre 2026; intégration soumise à PR.

## Contexte

Aucun accès à un runtime AEM contrôlé avant la première bêta techniquement stable hors AEM et le passage du repository en public. Ce manque d'accès ne bloque ni la construction du Reference Project ni le générateur. La bêta ne constitue pas une certification AEM. Les écarts runtime alimenteront le backlog; certains peuvent être structurants et bloquer la release stable.

## Décision

Offline-first, Contract-driven, Evidence-based, Runtime-validated. Offline signifie sans runtime AEM, pas nécessairement sans réseau pour l'installation des dépendances officielles. Aucun émulateur complet d'AEM. Exploiter les validateurs natifs avant un outil custom, privilégier des tests petits et maintenables, et intégrer les tests avec les fonctionnalités correspondantes.

| Niveau | Preuves attendues |
| --- | --- |
| L1 — Static Validation | XML/JSON/YAML, FileVault, propriétés typées, scopes, chemins, références et identifiants. |
| L2 — Contract Testing | Resource types versionnés, policies, style IDs/classes, configurations, clientlibs, contrats Adobe et fixtures tracées. |
| L3 — Simulated Provisioning | Remapping attendu vers deux tenants, isolation, références internes/externes, profils linguistiques; simulation du contrat voulu, jamais preuve du comportement Adobe. |
| L4 — Browser Testing | Vite, Playwright, axe-core selon scénarios utiles, HTML représentatif, assets locaux, contextes, viewport/conteneur, light/dark, interactions natives disponibles, clavier, cas limites et visual regression. |
| L5 — End-to-end Build | Génération déterministe, projet externe autonome, build thème et packaging officiel, lockfiles, archives imbriquées, absence de secrets et provenance. |
| L6 — AEM Integration | Import, création de deux sites, remapping réel, Page Editor, publication, thème, pipeline et rollback si accessible; après accès bêta, #6. |

## Deux modes de développement — D3 ADAPT

Offline-first ne signifie pas Offline-only. Le Lab local sur fixtures et le build/watch Vite restent disponibles et partagent les mêmes sorties Theme. Toutefois, l'activation du Live Development natif et son orchestration ne sont pas livrées : le TSO a approuvé la disposition ADAPT le 21 décembre 2026 dans [#82](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/82). L'examen des sources Adobe Site Theme Builder 6.0.1 a relevé une validation TLS désactivée, une écoute sans binding loopback explicite et le transfert des requêtes non substituées; ces risques source-level n'ont pas fait l'objet d'une exposition ou d'un test réseau réel. Ne pas lancer le proxy ni accepter ce risque implicitement.

Avant toute connexion AEM, #6 doit disposer d'une solution approuvée démontrant le binding loopback du proxy et de BrowserSync/UI, la validation TLS, le traitement adéquat des requêtes et credentials, une configuration explicite et l'arrêt propre. La substitution des assets, le reload, l'authentification et le round-trip des sources restent à qualifier dans un environnement autorisé; aucune preuve n'est revendiquée ici. Le workflow natif Front-End Pipeline reste distinct. Le Lab ne remplace ni le proxy Adobe ni un runtime AEM.

## Public reference sources

| Source | Usage | Limites |
| --- | --- | --- |
| [AEM Component Library](https://www.aemcomponents.dev/) | Référence composant : HTML, JSON, configurations, états, exemples natifs. Bundle 2.33.0 observé le 14 décembre 2026, pas une version garantie du runtime cible. | Couverture partielle, évolutions indépendantes, différences de version et contexte. |
| [WKND Reference Site](https://wknd.site/) | Référence site : compositions de pages, interactions, navigation, liens, responsive, contextes réels. | Projet full-stack, styles et proxies WKND distincts de Quick Site Creation; ne pas traiter comme contrat normatif. |
| [WKND source](https://github.com/adobe/aem-guides-wknd) | Corréler configurations, templates, policies et rendu, lorsque version correspondante identifiable. | Aucun fork/clone comme baseline; certains assets Adobe Stock/tiers ont des droits distincts. |
| [Core Components](https://github.com/adobe/aem-core-wcm-components) | Contrats versionnés, markup HTL, dialogues, clientlibs, tests. | Vérifier version de composant et version du bundle séparément. |
| [Standard Site Template](https://github.com/adobe/aem-site-template-standard) | Référence de provisioning et configuration Quick Site Creation. | Jamais dépendance de build, ni copie de baseline. |
| [Site Template Builder](https://github.com/adobe/aem-site-template-builder), [Site Theme Builder](https://github.com/adobe/aem-site-theme-builder), [Experience League](https://experienceleague.adobe.com/), [FileVault](https://jackrabbit.apache.org/filevault/validation.html) | Contrats normatifs, build, packaging et validation native. | Runtime réel toujours nécessaire pour confirmer les hypothèses d'intégration. |

### Acquisition et provenance des fixtures

- Hiérarchie des preuves : contrat officiel/versionné et code upstream correspondant, rendu public observable, fixture originale représentative, hypothèse explicitement identifiée. Comparer les sources; documenter les contradictions, ne pas les corriger silencieusement.
- Fixtures HTML minimales, originales ou réutilisées uniquement avec licence compatible vérifiée et notices appropriées. Ne pas redistribuer les photos, contenus, branding ou assets tiers WKND/Component Library sans droit; remplacer par contenu et images originaux/synthétiques. Pas de copie de site complet ni de scraping massif. Ne pas embarquer credentials, cookies, données personnelles ou tracking.
- Manifeste de provenance : URL, date d'observation, version bundle/resource type si connue, commit/tag upstream si disponible, scénario, empreinte du snapshot normalisé, licence/notices et transformations. Version inconnue explicitement marquée; ne pas déclarer la correspondance comme démontrée.
- Tests déterministes sur fixtures locales versionnées, sans accès live aux sites de référence. Les dépendances de build légitimes sont installées séparément. Un éventuel check live de drift est opt-in/manuel ou non bloquant, ciblé, respectueux des limites et conditions d'utilisation, sans soumission de formulaires, authentification ou modification distante. Aucun renouvellement automatique des snapshots. Une panne externe ne bloque pas le CI.
- Offline Component Showcase/Lab et validateurs livrés dans les projets générés lorsqu'utiles, autonomes et sans référence obligatoire à l'initializer. Le lab ne contient pas de runtime AEM et n'est pas inclus dans dist ou les assets publics du Site Template par défaut. Réutiliser la vraie feuille de style compilée; ne pas réimplémenter Core JS pour faire passer les tests. Interactions non reproduisibles marquées non validées.

## Lifecycle de validation

Specified → Implemented → Offline Validated → Runtime Validated. Distinguer preuve, hypothèse, non applicable, échec et non testé; garder une matrice par capacité et lier les tests/artefacts. Un test sur fixture ne valide ni le rendu HTL réel ni l'authoring. Les gates offline G1/G2/G3/G5/G6 sont bloquants pour la bêta; G4 (runtime) est différé et bloquant pour la release stable sur le scope revendiqué. Ne pas marquer G4 vert ni fermer #6 avant preuves. MSM/Live Copies, routing/error handling et migration restent des POC à scope explicite; ne pas annoncer comme supportées les capacités non démontrées.

## Roadmap et release

Phase privée : #3 → #4 → #5 → #7 → #8 → #9 (tests incrémentaux). #6 n'est pas une dépendance du générateur. Phase bêta proposée : revue readiness, licence, audit du code/historique/secrets/fixtures et droits de redistribution, approbation explicite du passage en public et de la prerelease v0.1.0-beta.1; aucune publication implicite. Puis #6 et feedback bêta, triage par gravité, correctifs et enrichissement des tests offline lorsqu'un écart est reproductible. #10 couvre la préparation de la bêta puis la release stable v0.1.0 après G4 et approbation. Aucune date imposée; le plan de publication et l'accès AEM restent des dépendances externes.

## Clarification Product Rebaseline — 19 décembre 2026

D6 et tous les quality gates restent applicables. Le parcours offline E2E représentatif n'est pas une réduction de scope. La [Public Readiness Review](../roadmap.md#public-readiness-gate--10) et la transition publique autorisée, puis vérifiée, précèdent #6; décision distincte de la release GitHub et de la distribution npm. La cible v0.1.0-beta.1 est un prototype validé offline, v0.1.0 un prototype stable dans le scope effectivement validé sur runtime AEM, non Production-ready ni certifié Adobe. Aucun changement de validation G4.

## Conséquences

Le projet continue sans runtime. La confiance offline est documentée sans confusion avec une certification AEM. Le développement et les validations ne supposent pas un accès à un environnement client ni à un AEM SDK. Les noms des outils et structures de fixtures sont des propositions, à implémenter progressivement dans les Issues existantes. Les validations live publiques ne se substituent jamais à l'import de notre propre ZIP.
