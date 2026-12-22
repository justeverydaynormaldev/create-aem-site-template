# G6-D — tarball local et preuve générateur

## État

Cette note décrit les preuves automatisées préparées pour Foundation CI; elle
ne vaut pas résultat de CI ni acceptation du jalon. Aucun résultat n'est déclaré
PASS tant que le workflow Foundation CI n'a pas exécuté le commit de cette PR.
Le mainteneur conserve la décision d'intégration.

## Périmètre et preuves attendues

- **Générateur** : package npm privé, tarball créé localement par `npm pack`,
  inventaire strict, runtime Ajv/Saxes bundlé et chargement du payload depuis le
  package. Aucun registre, publication ou outil GitHub central n'est utilisé à
  l'exécution du générateur.
- **Projet généré** : neuf générations hors dépôt, avec l'identité source
  (`reference-site`) pour comparer directement manifests, nodes et binaries au
  fixture indépendant `profile-graph.mjs`, sans remappage de l'oracle.
  Validations L1/L2/inventaire/L3; trois refus Essential + Showcase, replay, et
  génération interactive/déclarative comparées par chemins, octets et modes.
- **Absence de fallback** : exécution distincte du package avec le candidat
  exact au fallback adjacent (`node_modules/reference-project`) présent. Une
  sonde retire l'inventaire, l'autre le corrompt; chaque exécution doit échouer
  sans créer la destination. Les réussites `npm exec` depuis un répertoire hors
  Git ne sont pas présentées seules comme une preuve que le checkout n'a pas été
  consulté.
- **Builders du projet généré** : le harness existant consomme le tarball pour
  Essential FR et Starter EN/FR avec deux identités variables
  (`templateId != tenantId`), puis exécute les validations et builders Adobe déjà
  retenus. Le contrat CLI conserve `npmName = template.id`; les tests
  `identity-remapping` existants vérifient séparément un `npmName` indépendant.
  Cela valide les contrats de build du projet généré, pas un runtime AEM, un
  déploiement ou une opération Author/Publish.

La preuve est ajoutée à la Foundation CI existante, sans nouveau workflow
central, élargissement de permissions ou relâchement des gates. Les rapports
locaux du packer et des builders sont des artefacts de CI; ils doivent être
examinés avec le statut du workflow et les logs correspondants.

## Commandes CI

```sh
npm ci --prefix initializer
npm test --prefix initializer
npm run test:pack --prefix initializer
```

Le job fixe npm à `10.9.4`; l'acceptation du tarball utilise `npm exec
--offline --ignore-scripts`, un cache isolé initialement vide et des destinations
externes neuves. Le même job exécute les suites existantes, les validations du
Reference Project et les builds concernés. Aucun test local qui traverse
`reference-project/.github/agents` ou `reference-project/theme/.github/agents`
n'est exécuté dans cet environnement.

## Limites et écarts ouverts

1. **CI non observée ici** : les résultats des tests, de la matrice, des deux
   builds et de la durée totale du job restent à obtenir depuis Foundation CI.
   Le timeout existant de 15 minutes est inchangé; en cas de dépassement, traiter
   le coût comme un gap et ne pas assouplir les gates.
2. **Provenance des dépendances** : `npm ci` applique l'intégrité SRI du
   `package-lock.json`; le packer vérifie ensuite métadonnées de lock cachées,
   versions, octets emballés et notices. Il ne calcule pas à nouveau le SRI à
   partir des tarballs du registre.
3. **AEM runtime** : non couvert par G6-D. Aucun lancement AEM, déploiement,
   publication npm/release, ou test réel Author/Publish n'est revendiqué.
4. **ZIP** : les contrôles de packages/builds Adobe ne revendiquent pas une
   reproductibilité binaire du ZIP.
5. **Décision de merge** : en attente de CI verte, revue et décision explicite
   du mainteneur.
