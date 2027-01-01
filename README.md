# create-aem-site-template

> **Source publique, prototype bêta offline; distribution proposée, non publiée.**
> Ce dépôt contient à la fois le Reference Project et l'initializer local; il
> n'est pas le projet autonome que l'utilisateur fera évoluer.

## Le produit

Le produit visé est un projet autonome de Site Template et de Site Theme natifs
AEM : sources, outils, validations, documentation et configuration GitHub.
L'initializer intervient uniquement pour créer ce projet; après génération,
aucune dépendance au dépôt parent, à l'initializer, à l'IA ni à un orchestrateur
central n'est requise.
Le Standard Site Template Adobe reste une référence, jamais une dépendance, un
fork ou une source téléchargée au build. Le produit vise les builders Adobe et
les Core Components natifs.

Le projet généré est autonome et personnalisable. Le thème utilise des tokens
dans `theme/src/tokens`; le Lab local permet d'observer le CSS compilé avec des
fixtures. Le [guide du Reference Project](reference-project/docs/native-vertical-slice.md)
décrit le Lab, les validations, les commandes de build et le ZIP Adobe.

## Prérequis

Pour le pack local et la génération : Node.js `>=22.12.0` et npm `10.x`. Le
build natif du projet de référence requiert aussi Java 17 et Maven 3.9; les
tests du Lab nécessitent Chromium via Playwright. Ces outils ne sont pas requis
pour exécuter l'initializer.

## Créer et utiliser un tarball local

Dans un checkout, installer les dépendances verrouillées puis produire le
tarball candidat localement :

```sh
npm ci --prefix reference-project
npm ci --prefix initializer
PACKAGE_DIR="$(mktemp -d)"
npm run pack:local --prefix initializer -- --output "$PACKAGE_DIR"
```

Le fichier `create-aem-site-template-0.1.0-beta.1.tgz` et son rapport sont écrits dans
`PACKAGE_DIR`. Ce n'est ni une publication npm ni une commande `npm create`
publique.

Créer un fichier de configuration et générer dans un dossier externe vide :

```sh
cat > "$PACKAGE_DIR/config.json" <<'EOF'
{
  "template": {"id": "northstar"},
  "tenant": {"id": "northstar-content"},
  "content": {
    "language": "en-fr",
    "profile": "starter",
    "showcase": false,
    "defaultLanguage": "fr",
    "homeSlug": {"en": "home", "fr": "accueil"}
  }
}
EOF
cd /tmp
npm exec --offline --yes --ignore-scripts \
  --package="$PACKAGE_DIR/create-aem-site-template-0.1.0-beta.1.tgz" -- \
  create-aem-site-template generate \
  --config "$PACKAGE_DIR/config.json" \
  --output /tmp/northstar
```

Le dossier `/tmp/northstar` doit ne pas exister. Les options de génération et
les règles de sécurité du système de fichiers sont détaillées dans le
[guide CLI](docs/initializer-cli.md).

## Personnaliser, valider et builder

Depuis le projet généré :

```sh
npm ci
npm ci --prefix theme
npm run validate:site
npm test
npm --prefix theme run typecheck
npm run build:theme
npm run lab
```

Avant `npm run test:lab`, arrêtez le serveur lancé par `npm run lab` : Playwright
démarre son propre serveur sur le port 4173 et échoue si ce port est déjà
occupé. La commande exécute les tests browser après installation de Chromium
(`npx playwright install chromium`). Après modification des tokens,
`npm run build:theme` reconstruit le thème. Avec Java 17 et Maven
3.9 installés, `npm run build` assemble et valide le package Adobe natif.
Consulter le [guide de démarrage et de packaging](reference-project/docs/native-vertical-slice.md)
pour les profils, options, sorties et limites de chaque validation.

## Licence et état de validation

Les contributions originales et actifs originaux sont sous MIT; les licences et
notices tierces restent intactes. Voir [LICENSE](LICENSE),
[l'inventaire des licences et actifs](reference-project/docs/licences-et-actifs.md),
[SECURITY.md](SECURITY.md) et le
[notice des dépendances bundlées de l'initializer](initializer/THIRD-PARTY-NOTICES.md).

La génération, les validations L1–L3, les tests du Lab et le packaging vérifient
des contrats et fixtures locaux hors AEM. Ils ne prouvent ni l'import/rendu
runtime, ni le déploiement, ni la certification Adobe. G4 runtime n'est pas
validé; le statut et les limites sont décrits dans le
[dossier G6-D](docs/evidence/npm-initializer-g6d.md) et la
[roadmap](docs/roadmap.md). Le projet n'est pas présenté comme Production-ready
et aucune promesse de support n'est faite.

Le dépôt source est public. Une release GitHub, la distribution npm et toute
opération AEM requièrent chacune une autorisation séparée; aucune n'est impliquée
par le pack local. Le risque résiduel AdmZip est accepté pour cette bêta offline,
sans correction revendiquée. #6/G4/L6, D3 et G7-C live restent différés.
