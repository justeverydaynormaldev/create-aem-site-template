# CLI de l'initializer

L'initializer privé est un package Node ESM séparé dans `initializer/`. Node
`>=22.12` et npm `10.x` sont requis. Son binaire utilise l'arbre source suivi
`reference-project/`; il ne télécharge, n'installe, ne construit et n'exécute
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

Le fichier `generation-provenance.json` décrit les paramètres normalisés, la
baseline acceptée (`8413d22ae6ad81d2317df308ea5284baa66e5b14`), les versions des
contrats utilisées et le digest du projet matérialisé. `sha256-tree-v1` parcourt
les chemins POSIX en ordre UTF-8, ignore la provenance elle-même, puis ajoute la
racine et chaque fichier/répertoire avec un en-tête binaire (type, longueur du
chemin, mode POSIX, longueur du contenu en octets), puis le chemin UTF-8 et les
octets du fichier. L'en-tête code le type sur 1 octet, la longueur du chemin et
le mode sur 4 octets chacun, et la longueur du contenu sur 8 octets, en
big-endian. Les répertoires ont une longueur de contenu nulle. Tous les chemins
du projet généré sont couverts, hormis ce fichier de provenance. La copie source
omet `.git`, `node_modules`, `dist`, `target`, `.cache`, `cache`, `.npm`,
`playwright-report`, `test-results` et `coverage` à tout niveau. Le digest peut être
recalculé avec `verifyProvenance` dans `initializer/src/generate.mjs`; il décrit
le snapshot réellement généré, pas son commit source historique. Aucun chemin,
horodatage, secret ou valeur aléatoire n'entre dans la provenance.

La génération valide et matérialise d'abord dans un staging temporaire voisin,
vérifie l'intégrité, puis réserve la cible par création exclusive et copie chaque
élément sans écrasement. Les liens symboliques, noms non portables/réservés et
collisions de casse sont refusés. Sur échec, le rollback retire seulement les
éléments créés par cette opération dont l'identité et le contenu sont inchangés;
les éléments concurrents ou ambigus restent en place et sont signalés.

Le modèle opérationnel couvre les races ordinaires entre invocations et
substitutions détectables. Il n'est pas une transaction filesystem portable et
ne se prétend pas résistant à un processus malveillant de même UID capable de
remplacer arbitrairement des chemins entre des appels système. Les ancêtres de
sortie doivent déjà exister et ne pas être des liens symboliques. Les vérifications
en CI peuvent confirmer l'inclusion inchangée des instructions/outils autonomes
du Reference Project et l'exclusion des fichiers mainteneur; l'agent local
n'interprète pas ces fichiers.

Ce jalon ne réalise pas le tarball, l'inventaire de transport ou la validation de
distribution npm de G6-D. Il ne certifie ni runtime AEM ni ZIP reproductible.
