# NPM Initializer — Final Acceptance Review — ACCEPT

## État

22 décembre 2026 · Issue #8 · G6 · TSO : ACCEPT

Le TSO accepte le résultat et l'intégralité des réserves/handoffs de la [Final Acceptance Review](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/8#issuecomment-7963031157) ([approbation](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/8#issuecomment-7963152020)). Le [plan G6 approuvé](../npm-initializer-implementation-plan.md) est exécuté dans son périmètre. Baseline historique du Reference Project : `8413d22ae6ad81d2317df308ea5284baa66e5b14`; baseline technique G6 acceptée : `2ba8c9c613fc8784468bad120dea67d36c6a164b` sur main.

G6 prouve un initializer privé, autonome, déterministe, sans IA, et le build offline de projets représentatifs réellement générés. Ce résultat ne vaut ni acceptation G4 runtime, ni preuve E2E complète G5/L5, ni autorisation de publication/release. #8 sera clôturée après intégration et vérification CI de ce closeout; #9 n'est pas amorcée.

## Périmètre et mécanismes de preuve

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
Reference Project et les builds concernés. Les restrictions locales de l'agent sur les fichiers d'agents/skills ont été respectées; la CI native complète fournit les contrôles applicables, sans contournement.

## Limites et écarts ouverts

1. **Validation indépendante** : inspection des diffs, logs CI et métadonnées d'artefact; pas de réexécution locale intégrale ni de téléchargement indépendant de l'artefact. La CI normative prouve le contenu et les parités. Le timeout existant de 15 minutes est conservé.
2. **Provenance des dépendances** : `npm ci` applique l'intégrité SRI du
   `package-lock.json`; le packer vérifie ensuite métadonnées de lock cachées,
   versions, octets emballés et notices. Il ne calcule pas à nouveau le SRI à
   partir des tarballs du registre.
3. **AEM runtime** : non couvert par G6-D. Aucun lancement AEM, déploiement,
   publication npm/release, ou test réel Author/Publish n'est revendiqué.
4. **ZIP** : les contrôles de packages/builds Adobe ne revendiquent pas une
   reproductibilité binaire du ZIP.
5. **Sécurité filesystem** : garanties de rollback pour les races ordinaires et substitutions détectables, pas de transaction portable ni de garantie contre un processus malveillant de même UID (voir [CLI](../initializer-cli.md)).

## Livrables et preuves exécutées

| Work item | Intégration | Validation post-merge |
| --- | --- | --- |
| #92 — G6-A Shared Profile Materialization & Profile-ready Build | [PR #96](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/96), `9e8d0cdcf0b1f9eb61564bc5364205c4a0743c1c` | [CI #197](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50936731547) PASS |
| #93 — G6-B Identity & Standalone Project Contract | [PR #97](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/97), `ee8fb43e60fe5878392b6d005742fa8b2723e863` | [CI #211](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50964913144) PASS |
| #94 — G6-C Deterministic CLI & Configuration | [PR #98](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/98), `1289a972c995a18374066127cb6f3b81bed6ebc1` | [CI #217](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/51088146537) PASS |
| #95 — G6-D Local Tarball & Generator Acceptance | [PR #99](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/99), `2ba8c9c613fc8784468bad120dea67d36c6a164b` | [CI #223](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/51134320608) PASS |

CI [#222 pré-merge](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/51126325991) et #223 post-merge SUCCESS, toutes étapes réussies. Main et les 14 blobs intégrés vérifiés par comparaison avec le head revu. Node 22.24.0, npm 10.9.4, Java 17.0.21.1, Maven 3.9.15. Les locks des sources n'ont pas changé; dans les projets générés, uniquement les métadonnées racine d'identité sont remappées, puis les locks restent inchangés pendant install/build.

- 26/26 tests initializer, 451/451 source, 66/66 distribution (3 × 22), 160/160 Lab (4 × 40), 3/3 Python. 4 builds Adobe natifs, 12 validateurs FileVault chacun, reports et parités, 21 sources Theme, rebuild autonome et token customization PASS.
- 9/9 configurations générées physiquement hors dépôt depuis le même tarball (EN, FR, EN/FR × Essential sans Showcase, Starter sans/avec Showcase), 3/3 rejets Essential + Showcase sans destination. L1/L2/inventaire/L3 et oracle indépendant; replay paths/bytes/modes, parité interactive/déclarative, refus overwrite/traversal et inventaire absent/corrompu sans fallback. Modes help/version/validate sans génération.
- Essential FR alpha et Starter EN/FR bravo générés depuis tarball avec identités non défaut et templateId distinct de tenantId; preuves historiques Essential EN pré-identité et Reference Project conservées. npm ci et builds distincts du scaffolding offline.
- SHA-256 du tarball : `a339664469cb5886f7e5e1a08011cdc391a9c0a4df06c9338f0ae2fd2a945fb9`; snapshot `sha256-tree-v1` du payload effectivement consommé : `6b22e3ff902f31ce40697cb50748fa4a731ee74ef99b4a812654be5f5d98e08c`. Valeurs identiques observées pré/post-merge, sans garantie générale de reproductibilité du tarball ni des ZIP Adobe. L'artefact Actions `reference-site-native-slice` #17581130648 (CI #223) contient le rapport de pack et les preuves natives; le SHA tarball n'est pas le digest de l'artefact Actions. La baseline historique et le snapshot effectivement packagé sont distincts.

## Delivery et réserves/handoffs acceptés

Quatre délégations natives Copilot, reprises ciblées, review indépendante, validations pré/post-merge. Les fermetures automatiques au merge malgré les références non fermantes ont nécessité vigilance; #95 a été fermée avant la validation post-merge par GitHub, DoD ensuite vérifiée et [closeout documenté](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/95#issuecomment-7963005913). #92–#95 sont closed/completed. Approbations manuelles des workflows conservées; aucune modification de gouvernance. La clôture finale #8 demeure conditionnée à la vérification du closeout intégré.

- #6 : G4 runtime, bloquant stable; D3 ADAPT, build/watch Vite offline uniquement, aucun proxy/live; qualification TLS/binding/requests avant activation. Carousel indirect/nested, import et Author/Publish sur environnement autorisé. MSM, routing et migration restent non démontrés.
- #9 : E2E, matrice L5 complète génération/build/validation et consommation GitHub réelle du projet généré, QA Reporter mainteneur-only. Outillage autonome conservé, agents/skills facultatifs; invocation effective non revendiquée. Aucun démarrage #9.
- #10 : droits/licences, audit/sécurité/public readiness, trois advisories modérées héritées conservées comme réserve historique même si npm rapporte zéro vulnérabilité dans les exécutions observées; dépréciations non bloquantes. Publication npm, distribution, visibilité, release et déploiement AEM seulement après approbations distinctes. Aucun changement de scope, publication/release/tag ou déploiement dans G6.
