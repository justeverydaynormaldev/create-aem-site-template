# CLI de l'initializer

La source de l'initializer est un package Node ESM privé dans `initializer/`.
Node `>=22.12` et npm `10.x` sont requis. Depuis le checkout, son binaire
utilise l'arbre source suivi `reference-project/`; depuis le tarball, il utilise
son payload embarqué. Il ne télécharge, n'installe, ne construit et n'exécute
aucun outil externe pendant la génération.

```text
create-aem-site-template init [--output <dossier>]
create-aem-site-template validate --config <fichier.json>
create-aem-site-template generate --config <fichier.json> --output <dossier>
create-aem-site-template --help
create-aem-site-template --version
```

`init` exige un TTY et pose les mêmes paramètres que le mode JSON. Sans `--output`,
le dossier cible est l'identifiant du template dans le répertoire courant.
`validate` ne crée aucun projet. `generate` est non interactif. Une destination
existante est toujours refusée, même vide. Les options inconnues, répétées ou
incomplètes, les clés JSON répétées et les clés de configuration inconnues sont
des erreurs.

Exemple minimal :

```json
{
  "template": {
    "id": "northstar",
    "title": "Northstar"
  },
  "tenant": {
    "id": "northstar-content"
  },
  "content": {
    "language": "en-fr",
    "profile": "starter",
    "showcase": false,
    "defaultLanguage": "fr",
    "homeSlug": {
      "en": "home",
      "fr": "accueil"
    }
  }
}
```

`template.id` est requis. Les autres valeurs par défaut sont le titre égal à
l'identifiant, la description `AEM Site Template`, `createdBy` égal à
`Everyday Normal Dev`, la version `0.1.0`, le tenant égal à l'identifiant,
`groupId` égal à `local.<template.id>`, le thème `<template.id>-theme`, sa version
égale à celle du template, `language=en-fr`, `profile=starter`, `showcase=false`,
`defaultLanguage=en` et les slugs `home`/`accueil`. Langues supportées : `en`,
`fr`, `en-fr`; profils : `essential`, `starter`. Showcase avec Essential et les
slugs réservés/collisions sont refusés. `defaultLanguage` doit faire partie des
langues sélectionnées.

Le fichier `generation-provenance.json` distingue `snapshot.digest`, calculé sur
le payload approuvé effectivement copié avant profil/remapping, et `result.digest`,
calculé après matérialisation et avant ajout de la provenance. La baseline acceptée
(`8413d22ae6ad81d2317df308ea5284baa66e5b14`) est une référence historique distincte
de l'empreinte du checkout consommé. `initialContracts.site` vient de
`manifests/site-foundation.json` (`identity.contractVersion`); `initialContracts.themeBuilder`
vient de la dépendance déclarée `@adobe/aem-site-theme-builder` du Theme.
`theme/package.json.version` reste une version d'artefact et n'est pas présentée
comme version de contrat. Nom et version de l'initializer proviennent de son
`package.json`, sans seconde copie de littéral.

`sha256-tree-v1` parcourt les chemins POSIX en ordre UTF-8, ignore la provenance
elle-même, puis ajoute la racine et chaque fichier/répertoire avec un en-tête binaire (type, longueur du
chemin, mode POSIX, longueur du contenu en octets), puis le chemin UTF-8 et les
octets du fichier. L'en-tête code le type sur 1 octet, la longueur du chemin et
le mode sur 4 octets chacun, et la longueur du contenu sur 8 octets, en
big-endian. Les répertoires ont une longueur de contenu nulle. Tous les chemins
du projet généré sont couverts, hormis ce fichier de provenance. La sélection
réutilise l'allowlist explicite des sources Theme de
`reference-project/scripts/source-selection.mjs` et les racines projet déclarées;
elle préserve notamment les outils GitHub autonomes et `.env.example`. `.env`
(sauf `.env.example`), clés/certificats, `*.log`, `reports`, `node_modules`,
`dist`, `target`, caches, rapports de tests et couverture sont exclus. Les entrées
inconnues à la racine du Reference Project sont refusées. Le digest peut être
recalculé avec `verifyProvenance` dans `initializer/src/generate.mjs`. Aucun
chemin absolu, horodatage, secret ou valeur aléatoire n'entre dans la provenance.

La génération valide et matérialise d'abord dans un staging temporaire voisin,
vérifie l'intégrité, puis réserve la cible par création exclusive et copie chaque
élément sans écrasement. Les liens symboliques, noms non portables/réservés et
collisions de casse sont refusés. Sur échec, le rollback retire seulement les
éléments créés par cette opération dont l'identité et le contenu sont inchangés;
les éléments concurrents ou ambigus restent en place et sont signalés. Le staging
est supprimé élément par élément après vérification des identités et des ancêtres;
un staging modifié ou contenant un élément non possédé est conservé et signalé.

Le modèle opérationnel couvre les races ordinaires entre invocations et
substitutions détectables. Il n'est pas une transaction filesystem portable et
ne se prétend pas résistant à un processus malveillant de même UID capable de
remplacer arbitrairement des chemins entre des appels système. Les ancêtres de
sortie doivent déjà exister et ne pas être des liens symboliques. Les vérifications
en CI peuvent confirmer l'inclusion inchangée des instructions/outils autonomes
du Reference Project et l'exclusion des fichiers mainteneur; l'agent local
n'interprète pas ces fichiers.

## Tarball local (G6-D)

Le packaging local utilise les allowlists `files` et `bin` natifs de npm.
La source reste `private: true`. Seul le manifest staging de la version
explicitement approuvée `0.1.0-beta.1` omet `private`; les autres versions
locales valides restent privées. Identité et versions des locks sont vérifiées
avant staging. Un seul tarball candidat est produit, sans modifier la source.
L'empreinte du lock approuvé fige ses métadonnées et son graphe complet, SRI
inclus, hormis les deux versions racine de l'initializer; une modification
autorisée future du lock exige donc une révision explicite de cette empreinte.
Le tarball contient le `README.md` court, le `LICENSE` du package, son
`THIRD-PARTY-NOTICES.md`, les répertoires runtime/payload autorisés et les sept
packages bundlés; les six fichiers de licence amont disponibles sont conservés
et le texte amont complet manquant de Saxes est inclus dans le notice. Depuis
un checkout propre, installer d'abord les dépendances verrouillées du projet de
référence, puis celles de l'initializer :

```sh
npm ci --prefix reference-project
npm ci --prefix initializer
npm run pack:local --prefix initializer -- --output <dossier>
```

Le dossier de sortie doit être vide; le candidat s'appelle exactement
`create-aem-site-template-0.1.0-beta.1.tgz`. Voir le
[parcours consommateur](../README.md#créer-et-utiliser-un-tarball-local) pour
`npm exec --offline` depuis un dossier externe et la génération.
Le tarball local n'est pas publié. Une éventuelle distribution par registre ou
release GitHub relève de décisions ultérieures distinctes; aucune commande npm
publique n'est annoncée comme disponible.

Le packer charge les scripts de validation suivis dans `reference-project/`;
installer seulement `initializer/` ne fournit donc pas leurs dépendances, comme
Ajv. Après ces installations, la commande produit un tarball local et un
rapport. Le packer contrôle les chemins source suivis, les
versions/SPDX lockés des dépendances, les octets/modes réellement emballés, la
présence et l'intégrité des notices des sept packages et les types/chemins du
tarball avant extraction. Un inventaire canonique
embarqué couvre chemins, types, modes, tailles, SHA-256 et empreinte d'arbre.
La fermeture de modules moteur provient aussi de scripts Reference Project
suivis, est listée avec taille/mode/SHA-256 dans le rapport du pack, et est
inspectée dans le tarball; elle reste distincte du digest du payload produit.
Ajv/Saxes sont bundlés; le package staging ne contient aucun script npm et
`npm pack` comme les commandes de consommation utilisent `--ignore-scripts`.
Aucune publication npm n'est déclenchée.

En mode tarball, les scripts de contrat et le payload sont lus dans le package,
pas recherchés dans un checkout parent. La restauration de l'arbre temporaire est
différée jusqu'à la génération; un inventaire absent/corrompu échoue sans fallback
checkout. `help`, `version` et `validate` ne restaurent pas le payload. La preuve
G6-D d'exécution réussie depuis un répertoire hors Git et la sonde négative de
fallback sont distinctes : la première ne prouve pas à elle seule l'absence de
fallback; la seconde exécute un package dont le candidat adjacent
`node_modules/reference-project` est présent, avec inventaire absent puis corrompu,
et exige un échec sans projet créé.

La matrice dédiée vérifie neuf générations physiques contre l'oracle de graphe
indépendant, L1/L2/inventaire/L3, trois refus Essential + Showcase, replay et
parité générée interactive/déclarative. Foundation CI réutilise également le
tarball pour les deux builds représentatifs existants et conserve les autres
gates. Ces builds vérifient le projet généré et les builders Adobe déjà déclarés;
ils ne constituent pas une preuve du runtime AEM, d'un déploiement, d'une
publication ni de la reproductibilité binaire d'un ZIP.
Le projet généré est autonome, sans dépendance au dépôt parent, à l'initializer,
à l'IA ou à un orchestrateur. Le build natif requiert Java 17 et Maven 3.9;
les tests du Lab requièrent Chromium. #6/G4/L6 et D3 restent différés, ainsi que
G7-C live; le risque résiduel AdmZip est accepté pour la bêta offline seulement.

Limite de confiance documentée : `npm ci` vérifie le SRI du lockfile, puis le
packer contrôle les métadonnées de lock npm cachées, versions installées, octets
effectivement emballés et notices. Il ne re-dérive pas indépendamment le SRI
depuis les archives du registre. Voir le [dossier de preuve G6-D](evidence/npm-initializer-g6d.md)
pour l'état CI et les écarts qui restent à vérifier.
