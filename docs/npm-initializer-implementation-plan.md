# NPM Initializer — plan d'implémentation G6

> **Décision : APPROVE par le TSO le 21 décembre 2026**, selon les commentaires
> [7922740060](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/8#issuecomment-7922740060)
> et [7923084340](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/8#issuecomment-7923084340) de l'Issue #8.
> Ce document persiste le design approuvé; il ne constitue ni une preuve d'exécution,
> ni une validation runtime AEM. Baseline de revue : `8413d22ae6ad81d2317df308ea5284baa66e5b14`.
> Exécution séquentielle G6-A → G6-B → G6-C → G6-D; seul G6-A est amorcé par son
> autorisation distincte. Arrêt après la Final Acceptance Review humaine de #8; #9
> n'est pas amorcée ici.

## 1. Contrat de décision et limites

Le produit est le projet Site Template/Theme autonome généré; le générateur n'agit
qu'à l'initialisation. Le Standard Site Template Adobe est une référence
d'architecture, jamais une dépendance, un fork ou une source à télécharger au build.
Respecter D5/D7, SF4–SF6, ADR-0002 et les contrats Adobe officiels du Site Template
Builder, du Site Theme Builder et de FileVault. Le build de packaging reste celui du
builder Adobe; aucune archive AEM custom.

Séparer constamment :

1. **Générateur** — mécanisme déterministe d'initialisation, sans IA, réseau,
   provisioning, déploiement ni appel ultérieur depuis le résultat.
2. **Projet généré** — sources de Site Template et Theme autonomes, avec son build,
   ses lockfiles, validations et CI; librement modifiable après création.
3. **Runtime AEM** — Quick Site Creation, authoring, publication, delivery platform
   et opérations AEM, qui ne sont ni exécutés ni certifiés par le générateur ou le Lab.

Aucun changement de conception n'est autorisé par ce plan. Une découverte exigeant
un changement de contrat ou de scope, une permission supplémentaire, un risque
significatif ou un échec persistant impose l'arrêt et un nouvel arbitrage. Aucun
merge par l'agent; le mainteneur conserve la décision de merge. Aucun changement de
gouvernance, de protections, de visibilité ou d'approbation des workflow runs; aucune
création de repository distant, publication npm, release/tag, déploiement AEM,
mode autonome par défaut ou amorce de #9.

## 2. Décisions approuvées

### 2.1 Technologie et séparation build/scaffolding

Node ESM JavaScript, Node `>=22.12` (CI Node 22), npm 10.x (npm `10.9.4` épinglé
dans les validations). Utiliser d'abord les modules natifs (`parseArgs`, `readline`,
`fs`, `crypto`); pas de framework CLI ni de runtime TypeScript. Réutiliser Ajv
`8.20.0` et saxes `6.0.0` déjà présents pour schémas/inventaire/validation; toute
dépendance runtime du CLI doit être justifiée, exacte et lockée. Qualifier le
packaging npm natif `bundleDependencies` si nécessaire. Pas de Java/Maven, Git, IA,
réseau, clonage, installation du projet ni build implicite pendant le scaffolding.
Les installations normales et Node/npm/Java/Maven du build du projet généré restent
des opérations distinctes.

### 2.2 Configuration déclarative unique

Un contrat JSON v1 strict (JSON Schema et validations sémantiques), sans second
format YAML :

- `template.id` obligatoire; `title`, `description`, `createdBy` et version SemVer
  ont des valeurs par défaut documentées, version `0.1.0`.
- `tenant.id` facultatif, dérivé de `template.id` par défaut mais indépendant;
  `groupId` Maven facultatif, défaut `local.<template.id>`.
- `theme.name`/`theme.version` facultatifs, défaut
  `<template.id>-theme`/version du template.
- `content.language=en|fr|en-fr` (défaut `en-fr`), `profile=essential|starter`
  (défaut `starter`), `showcase=false`. La langue par défaut est déduite (`en`
  pour `en-fr`, sinon la langue unique); un override n'est admis que s'il est
  cohérent avec la sélection.
- `homeSlug` par langue : défaut `home`/`accueil`; valider collisions avec About,
  404 et Showcase, slugs et références.
- Locales réellement prises en charge : `en-CA`/`fr-CA`; documentation en français.

Pas de MSM/multi-market, langues supplémentaires, catalogue configurable, migration,
variante de bundler ni traduction IA. Les versions d'artefacts restent distinctes
des versions des contrats Site/Theme et des Core Components. Les paramètres, les
règles de nommage, defaults et versionnement sont les choix approuvés à stabiliser
dans #8; l'identité utilisateur n'est jamais interpolée dans un shell.

### 2.3 Interface indicative et moteur commun

Interface proposée :

```text
create-aem-site-template init [--output ...]
create-aem-site-template validate --config <json>
create-aem-site-template generate --config <json> --output <dir>
```

`init` sans argument en TTY ouvre le parcours interactif; `validate` ne crée ni ne
modifie de projet; `generate` est non interactif. Les réponses interactives
produisent le même objet normalisé que la configuration déclarative et appellent
exactement le même moteur. Sans TTY et sans configuration, erreur claire; arguments
inconnus, dupliqués ou manquants rejetés avant écriture; help/version sans effet;
code de sortie non nul en erreur. Pas de génération partielle ni de repli silencieux.

### 2.4 Matérialisation physique et profils

Matrice exacte : EN, FR, EN/FR × Essential sans Showcase, Starter sans Showcase et
Starter avec Showcase = neuf sélections. Les trois combinaisons Essential + Showcase
échouent avant toute écriture. Réutiliser les règles réelles de #5; la fixture
`tests/fixtures/profile-graph.mjs` reste un oracle indépendant, jamais le moteur.
En distribution, le profil sélectionné est réellement présent, non toutes les
variantes accompagnées d'un simple flag. Le build de la référence conserve son
défaut et ses neuf options; celui d'une distribution prend le profil du manifeste,
accepte au minimum la sélection exacte et refuse toute incohérence/expansion vers
du contenu absent. Adapter build, report verifier et chemins CI nécessaires.

Conserver l'oracle, les graphes, censuses, exclusions/branches, références, chemins,
binaires, quatre filtres et L3 sur deux identités disjointes. Le Lab de développement
reste complet indépendamment du payload : assets originaux nécessaires sous des
fixtures locales hors `site/jcr_root`, provenance et checksums conservés. Aucun
asset de développement, instruction IA ni workflow dans le ZIP AEM; allowlist des
21 sources Theme inchangée.

### 2.5 Remapping d'identité (G6-B, pas G6-A)

Après sélection seulement, inventorier paths et locators (pointeurs JSON, nœuds,
propriétés/index XML FileVault). Transporter les segments tenant des quatre racines
`/conf`, `/content`, `/content/dam`, `/content/experience-fragments` et remapper
références avec distinction entre `templateId` (préservé par la simulation L3,
paramétré par l'initializer), `tenantId`, nom npm/POM/metadata, identité Theme,
`openItem`, redirects, Home/slug, XF/CF, modèles, assets et filtres.

Utiliser la classification existante et une modification XML structurée/bornée,
avec assertions cardinalité/escaping; préserver types JCR, ordre, namespaces,
références Core, Style IDs, fingerprints normalisés et octets binaires. Pas de
`replaceAll` global. Adapter attentes build/report, tests, README/paths/globs/artefact
CI et metadata lockfile sans re-résolution ni mutation du graphe de dépendances.
Préserver les littéraux historiques/provenance légitimes; détecter résidus
non-classifiés, cibles manquantes, collisions et fuites cross-tenant. Tests
indépendants : `templateId != tenantId`, noms/versions non défaut, préfixes proches,
deux tenants distincts même si cible `alpha`/`bravo`. Aucun remapping runtime,
domaine ou provisioner delivery.

### 2.6 Prévalidation, écriture et sécurité (G6-C)

Valider configuration, sélection, identifiants, versions et chemins avant la cible;
refuser une destination existante, même vide (pas de `--force`), liens symboliques,
ancêtres dangereux, traversal de payload/remapping, noms portables réservés et
collisions de casse/chemins. Staging isolé, prévalidation de l'arbre et intégrité,
réservation exclusive de la destination; ne jamais écrire dans une destination
préexistante; cleanup des seuls fichiers créés par l'opération et erreurs explicites.
Ne pas copier secrets, caches, `node_modules`, `dist`, `.git` ou historique parent.
Préserver les fichiers de projet approuvés : configurations GitHub, `.gitignore`,
`.gitattributes`, `.nvmrc`, `theme/.env.example`, README, docs, tests et lockfiles.

### 2.7 Packaging npm local (G6-D, sans publication)

`reference-project/` reste la source unique suivie; staging de pack explicite et
inventaire trié (chemin relatif, SHA-256, taille/mode), sans copie versionnée
parallèle. `npm files` allowlist et `bin` natif. Comme npm filtre certains dotfiles
et lockfiles, employer des chemins de transport neutres reconstitués strictement
selon l'inventaire; inspecter le contenu réel du tarball (dotfiles, binaires,
lockfiles, tooling et dépendances incluses, exclusions). Ne packager que les
dépendances lockées nécessaires au CLI, sans installation réseau lors du lancement
du tarball et sans scripts d'installation/lancement implicites. `private: true`
tant que la distribution n'est pas autorisée; préserver notices et audit licence /
distribution pour #10. Aucun registre/publication : artefact local seulement.

### 2.8 Provenance déterministe

Fichier racine `generation-provenance.json`, distinct des six manifestes Site
Foundation et exclu du ZIP AEM : nom/version de l'initializer, schéma v1, baseline
acceptée et identité/empreinte exacte du snapshot réellement packagé après
adaptations (commit/tree ou digest canonique vérifiable), versions initiales des
contrats Site/Theme et paramètres normalisés non secrets. Pas d'heure, emplacement
absolu, identifiant aléatoire ni digest auto-référentiel; empreinte SHA-256 du
tarball dans une preuve externe.

L'origine historique n'est pas l'état courant. Ne pas déclarer un Git source vérifié
dans un dossier sans Git ou un repository ancêtre non pertinent; conserver les états
`git-verified` / `declared-not-verified` / `none` du package report et le cas
reference maintainer. Deux générations doivent produire les mêmes fichiers source,
paths et modes (hors sorties dev/fichiers temporels); aucune revendication de
reproductibilité binaire du ZIP Adobe.

## 3. Découpage autorisé et séquentiel

Chaque item a une PR courte liée à son Issue, sans fermeture automatique. Les items
suivants restent bloqués jusqu'à intégration vérifiée du précédent.

### G6-A — Shared Profile Materialization & Profile-ready Build (seul scope courant)

- Extraire la sélection de build et matérialiser réellement les neuf profils dans
  des dossiers externes; comparer avec l'oracle indépendant, trois rejets avant
  écriture; conserver le build de référence inchangé.
- Build d'une distribution guidé par son manifeste, sélection exacte au minimum,
  rejet de toute expansion; Lab autonome hors payload même sans les fixtures Starter.
- Adapter les tests profil-aware sans affaiblir G1–G3; tests de la référence et
  fixtures Showcase restent prouvés sur la source complète.
- Pas d'identité variable, CLI, provenance du générateur ni tarball.

### G6-B — Identity & Standalone Project Contract

Remapping réel FileVault/JSON/paths, identités/metadata/default language/home slug,
lockfiles sans résolution, tests d'absence de résidus, binaires et empreintes,
branch/collisions. Paramétrer build/verify, docs/Lab/CI paths et noms; conserver
gates, tooling et Theme autonome. Prouver des projets externes à identité non
défaut (`templateId != tenantId`) et chemins avec espaces; provenance source vs
checkout distinguée. Ne commencer qu'après intégration vérifiée de G6-A.

### G6-C — Deterministic CLI & Configuration

Schéma et normalisation, `init`/`validate`/`generate`, même moteur G6-A/B, erreurs et
preflight, no-overwrite/liens/traversal/cleanup, provenance stable. Tests positifs et
négatifs, TTY/non-TTY (ou harness); aucun `npm install` ni action distante lors du
scaffolding; sortie identique interactive/déclarative. Une seule config et source;
aucune dépendance nouvelle sauf justification. Ne commencer qu'après G6-B intégré.

### G6-D — Local Tarball & Generator Acceptance

Packaging natif/inventaire/SHA-256, bundle minimal; tester depuis un répertoire
externe hors repository et cache npm neuf :

```bash
npm exec --offline --yes --cache <isolated-cache> \
  --package=<absolute-local-tarball> -- create-aem-site-template generate \
  --config <json> --output <dir>
```

Qualifier cette commande avec npm 10.9.4; aucune résolution de registre. Contrôler le
payload complet, neuf configurations effectivement générées, L1/L2/inventaire/L3
sur chacune, trois rejets, replay déterministe, interaction/déclaratif et absence de
dépendance au parent/Git/IA. Tester suite et build natifs représentatifs (Starter
EN/FR et Essential unilingue non défaut), Lab complet, `npm ci` racine/thème
(préparation normale distincte), 12 validateurs, parités/ZIP/lockfiles, Theme
sources et token customization.

La matrice complète génération/build/validation et la consommation réelle GitHub
appartiennent à #9, non amorcée ici. Ajouter les tests G6 à Foundation CI par
réutilisation; pas de suppression/relaxation des gates existants ni workflow central.
Ne commencer qu'après G6-C intégré.

## 4. Preuves, livraison et Definition of Done

Réutiliser preuves source et CI intégrées au lieu de tout rejouer pour chaque item.
Chaque PR fournit les tests ciblés, la Foundation CI complète avec exigences
inchangées, review indépendante, résolution des findings et vérification du tree,
de l'intégration et de la CI post-merge avant clôture de l'item. Le workflow ne
doit pas être lancé sur un head de planification; `require approval for workflow
runs` est préservé. Délégation au Copilot Coding Agent seulement après GO,
confirmation observable d'assignation/prise en charge par timeline/PR/head et
review indépendante. Si un workflow est `action_required` sur le head implémenté
et vérifié, prévenir l'humain; ne pas contourner l'approbation. Pas de reprise
automatique présumée; fallback manuel si l'assignation est indisponible.

G6 DoD : neuf projets réellement matérialisés / trois rejets sans destination,
déterminisme et identité, intégrité du tarball, autonomie CLI et projets, preuve
de build et validations représentatives, conservation des contrats/gates/tooling,
réserves/handoff traçables, documentation CLI simple au repository. Cela ne revendique
pas G4, G5 consommation native, matrice complète L5 générée ni ZIP bit-reproducible.

Réserves/handoffs à préserver : D3 ADAPT (aucun proxy/live; build/watch offline;
gate TLS/binding/requests préalable en #6); risque Carousel indirect #6; MSM,
routing et migration restent des POC non démontrés; trois advisories modérés
hérités; limites de validation #4/#5/#7; #9 couvre la matrice E2E complète et le
QA Reporter mainteneur-only; #10 couvre droits, audit, sécurité, release et
distribution autorisés distinctement. G4 (#6) bloque la version stable, pas #8 ni
la bêta.

## 5. Arrêt et acceptation finale

Arrêter en cas de risque significatif, changement de contrat/scope, permission
supplémentaire, absence de preuve ou blocage persistant; rapporter les faits sans
présenter un test non exécuté comme réussi. Une décision de changement retourne au
mainteneur/TSO avant implémentation. Aucun changement de protections ou d'approbation
des workflow runs; aucun merge par l'agent.

La progression séquentielle s'arrête après la Final Acceptance Review humaine de
l'Issue #8. L'agent ne clôture pas #8, n'amorce pas #9 et ne publie, ne release,
ne tague ni ne déploie. Le mainteneur décide du merge.
