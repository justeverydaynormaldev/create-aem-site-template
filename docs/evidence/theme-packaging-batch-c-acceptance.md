# Theme & Packaging — Batch C evidence

## Statut et provenance

Dossier de preuves techniques proposé à la review humaine de #4/#5; il ne vaut ni acceptation finale, ni fermeture d'issue, ni autorisation d'amorcer les handoffs. La remédiation indépendante porte sur le commit `11cc63d07de0cb1ea1cb81afaa791ecbc34bac40` (branche `copilot/batch-c-packaging-acceptance`). Les ZIP et rapports sous `reference-project/dist/` sont des sorties ignorées, non versionnées et non publiées.

CI: `b6d6ead` (précédente Head documentaire) a passé en Foundation #176, run `50826999541` — 423 Node, 37 Lab, 3 Python et package natif. Ce run n'est pas la preuve remédiée finale. Le run `50834248573` cible maintenant `11cc63d` et reste `action_required` (approbation requise); aucune approbation n'a été demandée. Les validations locales ci-dessous documentent le remédiation, mais ne remplacent pas ce gate.

## Exécution des neuf sélections

Commande commune : `npm run build [-- --profile essential|starter --language en|fr|en-fr [--showcase]]`, puis `node scripts/verify-package-report.mjs` avec les mêmes options. Le défaut sans argument reste Starter EN/FR sans Showcase, dans `dist/`; les autres sélections et rapports sont isolés dans `dist/profiles/<profil>-<langue>[-showcase]/`. Les neuf packages ont été reconstruits avec succès et chaque paire ZIP/rapport a passé le vérificateur de parité du thème et du SHA-256.

| Sélection | ZIP (octets) | SHA-256 | Pages éditoriales / 404 / XF masters | Originaux / CF / modèles CF / pages Showcase |
| --- | ---: | --- | --- | --- |
| Starter EN/FR, défaut, sans Showcase | 105 835 | `60b3ff954c86a8f447b6c650031afc9959680b7328a5da71fce9545c6cbcdcb` | 4 / 2 / 6 | 5 / 4 / 1 / 0 |
| Essential EN, sans Showcase | 84 045 | `45a4ea40edca4b4176d372c2931d22dc44b56bf7f31452ad6a433a9afb3146f4` | 1 / 1 / 2 | 1 / 0 / 0 / 0 |
| Essential FR, sans Showcase | 84 196 | `276401c0ddde6e9c69ddd0f2bf7d40f277e383df354748ae6405b4cbdba94d89` | 1 / 1 / 2 | 1 / 0 / 0 / 0 |
| Essential EN/FR, sans Showcase | 88 410 | `c1aef0d329067593bbdec17090bad544b1db5040abc900f0cf78ded804f3bacb` | 2 / 2 / 4 | 1 / 0 / 0 / 0 |
| Starter EN, sans Showcase | 95 303 | `e61bbbcb3093afd7e6a49b9d210e3b3d82045b87faa98a4379485ccffaf26d17` | 2 / 1 / 3 | 4 / 2 / 1 / 0 |
| Starter FR, sans Showcase | 95 694 | `3bfc5fab037c4305fc24dfa5048a2f2510d54707a2f1929e79c7e701270f21cf` | 2 / 1 / 3 | 4 / 2 / 1 / 0 |
| Starter EN, Showcase | 107 666 | `6625cca0999df49da00fefa2154e4f73312150aa12c4c3b1866d5373d4cf9185` | 2 / 1 / 3 | 4 / 2 / 1 / 12 |
| Starter FR, Showcase | 108 659 | `246c64955d180c2e570909e786fbf9438d2cd1f4e4c6f9c57d91e450efb76ddd` | 2 / 1 / 3 | 4 / 2 / 1 / 12 |
| Starter EN/FR, Showcase | 130 385 | `7ebd8e540839cbb500a13560ce1d0dd852900236ed3a0ae813cf218fc02814c9` | 4 / 2 / 6 | 5 / 4 / 1 / 24 |

Pour chaque cas, les rapports enregistrent L1 et L2 `passed`, L3 `passed-simulation` sur deux tenants simulés, Adobe Template Builder `2.3.2`, et `BUILD SUCCESS` du plugin FileVault `1.4.0` après exécution des 12 validateurs natifs (dont filtres, DocView, dépendances, doublons UUID, type package et node types). La parité exacte du payload JCR et du filtre ainsi que celle du bundle Theme passent. Les censuses du tableau sont issues du graphe réellement assemblé. La Showcase n'est distribuée que lorsqu'elle est explicitement sélectionnée.

Les trois invocations `node scripts/build-package.mjs --profile essential --language <en|fr|en-fr> --showcase` ont été refusées par prévalidation. Avec un répertoire temporaire isolé, aucune n'a créé de staging ni laissé de sortie du package. Les contrôles ciblés confirment également les options inconnues, valeurs invalides/dupliquées, options sans valeur, chemins dangereux, doublons, symlinks, limites d'archive et octets de payload altérés.

## Métadonnées, provenance et copie externe

Les neuf rapports portent la provenance Git vérifiée du HEAD `11cc63d07de0cb1ea1cb81afaa791ecbc34bac40`. Une variable `GITHUB_SHA` est refusée si elle diffère du SHA Git vérifié. Hors Git, un SHA de 40 hex déjà déclaré est enregistré comme `declared-not-verified`, jamais comme preuve; sans déclaration, le rapport porte `commit=null`, source `none`. Aucun SHA arbitraire n'est promu en provenance vérifiée.

Les rapports inspectent les métadonnées FileVault réelles : `group=dev.everydaynormal.reference`, `name=reference-site.site`, `artifactId=reference-site.site`, `version=0.1.0`, `packageType=content`, `requiresRoot=false`, `cloudManagerTarget=none`, quatre filtres tenant/parts sans attribut de mode, le plugin Package Maven `1.4.0`, et la dépendance nodetype `biz.netcentric.aem:aem-nodetypes:2026.06.0`. Les manifestes de package POM, propriétés, définition, filtre et archive imbriquée sont contrôlés avant publication du ZIP.

Une copie entièrement externe du subtree `reference-project`, placée hors du parent Git et sans `.git`, a exécuté `npm ci`, `validate:site`, `npm test`, `npm ci --prefix theme`, typecheck/build Theme, package default et vérificateur. Résultat: 433 tests pass, 1 test Git-context skip, 0 échec; L1/L2/L3 sans issue; Theme build/typecheck pass; package 105 834 octets, SHA-256 `1603108062582e388e5646b1a27f04df847e042e1b7ca5565156e9f59e9c0208`; census Starter EN/FR corrigé = 4 CF; rapport `commit=null` et provenance `none`. Cette preuve confirme l'autonomie hors dépôt parent; elle ne prouve pas l'import ou l'exécution AEM.

## Portée des preuves et limites

| Critère | Preuve observée | Limite conservée |
| --- | --- | --- |
| G1.01–04 — syntaxe, manifestes, scopes, payload sans backend | L1/L2 sur le staging sélectionné; graphe contre l'oracle indépendant `tests/fixtures/profile-graph.mjs`; validation native Adobe/FileVault. L'archive extérieure contient exactement `package.json`, `site.zip`, `theme.zip`, `theme-sources.zip`; payload et filtre sont comparés aux octets du staging. | Pas d'import AEM, d'ACL ou de validation de modes en runtime. |
| G1.05–08 — Core, templates/policies, styles, configurations natives | Tests de profil conservent 27 contrats Core, 29 policies et 17 Style IDs; aucune modification de contrats, payload JCR source, policies, schemas ou dépendance. FileVault conserve ses validateurs natifs activés. | Authoring, résolution effective et rendu exigent AEM; les prérequis conditionnels ne deviennent pas des capacités actives. |
| G1.09–10 — contenu, identité et références | Oracle de graphe par sélection; contrôles de locale, `openItem`, redirects, shell/XF, DAM, CF et Showcase; références exclues absentes; graphe et sources JCR/manifeste/theme comparés à l'origine. | Parité d'archive et simulation ne démontrent pas le comportement d'import ni l'absence de tout écart runtime. |
| G1.11–12, G1.14 — multi-tenant, remapping, delivery | L3 simulé sur deux tenants dans chaque rapport; preuves source-level détaillées conservées dans [l'acceptation Site Foundation](site-foundation-source-acceptance.md). | Aucune requête HTTP, CDN, Dispatcher, Sling, URL/status réel ou delivery runtime n'est revendiqué. |
| G1.13 — profils | Neuf packages natifs contrôlés; tests positifs et négatifs ciblés, y compris les trois refus Essential + Showcase. | La génération de projets reste dans #8/#9; ce n'est pas la matrice des projets générés. |
| G1.15 — provenance et reproductibilité | SHA source, versions, SHA-256 et taille par artefact, parité des fichiers compilés et lockfiles inchangés consignés dans les rapports. | La reproductibilité binaire ZIP n'est pas revendiquée. Le gate CI courant reste à approuver. |
| G2 — autonomie du Theme | Pour chaque package, sources extraites dans un staging hors projet, `npm ci`, typecheck et build réussis; CSS/JS/resources comparés au bundle; personnalisation d'un token recompilée. Les 37 tests Lab ont passé sur cette version. | Pas de preuve de rendu ou d'authoring AEM. |
| G3 — packaging natif | Builder Adobe officiel, Theme Builder `6.0.1`, FileVault `1.4.0`; archives imbriquées inspectées, allowlists, paths, symlinks/doublons, filtre, payload et métadonnées vérifiés. | Aucun import réel n'est tenté ni certifié. |

Commandes de validation complètes exécutées sur le code livré : `npm test` (434/434), `npm run validate:site` (L1/L2/inventaire/L3 sans issue), `npm run test:lab` (37/37), `npm --prefix theme run typecheck`, `npm run build:theme`. Environnement observé : Node `v24.22.1`, npm `11.19.1`, Java `17.0.21.1`, Maven `3.10.2`; cibles : Node 22, npm 10 et Maven 3.9 (Java 17). Les résultats locaux ne prouvent pas l'exécution sur les versions CI ciblées. `npm ci` n'a modifié aucun lockfile ni ajouté de dépendance; il signale trois advisories modérés hérités.

La revue CodeQL n'a détecté aucun langage analysable et n'a donc exécuté aucune analyse; aucun résultat CodeQL positif ou négatif n'est revendiqué. Aucun secret n'a été détecté dans les fichiers modifiés.

## D3, handoffs et revue humaine

La décision D3 ADAPT approuvée dans #82 demeure : Vite watch/build et le Lab sont conservés; l'activation/orchestration live Adobe est différée pour les risques TLS/bind/proxy examinés. Ne pas lancer le proxy. Qualification sécurité et runtime appartiennent à #6; G4 reste bloquant pour la stable. Les chantiers #7, #8, #9 et #10 restent des handoffs, non amorcés par ce dossier. Le contexte des preuves antérieures #63–#81 et des preuves source G1.01–15 est maintenu dans les documents référencés ci-dessus; il ne transforme pas une simulation en preuve runtime.

**À la review humaine :** examiner les preuves locales, la matrice sur `11cc63d`, la copie externe sans Git et les runs CI. `50826999541` sur `b6d6ead` est passé mais est obsolète pour le finding remédié; `50834248573` sur `11cc63d` reste `action_required`. Approuver le workflow selon la politique du dépôt si souhaité. Aucune clôture de #4/#5, décision d'acceptation finale, merge, release, publication ou opération AEM n'est revendiquée ici.


## Final Acceptance Review — ACCEPT (21 décembre 2026)

Le TSO approuve l'acceptation finale Theme & Packaging (#4 et #5), la persistance du closeout et la clôture après vérification des quality gates et de l'intégration de ce dossier. La section historique ci-dessus décrit l'état avant décision, et non le statut courant.

- Baseline intégrée et vérifiée : `fe33ebfcf2d073dd50862cdb6d1db84cdd3924e7` (PR #85), [CI #179](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50838751617) passée : 434/434 Node, 37 Lab, 3 Python; FileVault (12 validateurs), métadonnées, parité, autonomie Theme et personnalisation des tokens validées. ZIP par défaut Starter EN/FR sans Showcase : 4 CF, 1 modèle CF, SHA-256 `a74a913f2ce064c4fc32d2b85cb63886792e33b7dbef4d2f4492b77edf3bcfb8`, artefact CI 17453033967. La [CI #178](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50835678991) et la CI post-merge #179 remplacent le statut d'attente des runs historiques ci-dessus.
- Acceptation offline G1 package-level, G2 et G3 dans le scope des issues #4/#5; 27 contrats Core, 17 Style IDs, 29 policies; neuf sélections valides et trois refus Essential + Showcase. Matrice et copie externe : preuves d'exécution examinées indépendamment avec les sources et logs, mais non réexécutées indépendamment. La copie externe sans Git a 433 pass, 1 skip Git-context non applicable, 0 échec.
- Réserves conservées : trois advisories modérés hérités; aucune analyse CodeQL effectuée; aucune reproductibilité binaire ZIP, import AEM, authoring, runtime ni certification revendiqués. Aucun changement de contrats, quality gates ni gouvernance accepté.
- D3 ADAPT (#82) demeure : Vite watch/build et Lab offline préservés; activation live Adobe bloquée avant qualification TLS, bind et proxy en #6. G4 reste bloquant pour la stable, pas pour la bêta offline.
- Handoffs : #7 G5 Standalone Developer Experience (prochain increment); #8 G6 initializer; #9 validation intégrée des projets générés et reporter mainteneur-only; #10 Public Readiness, puis #6 runtime G4. Aucune publication, release, visibilité ou opération AEM implicite.
- Traçabilité : [review #4](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/4#issuecomment-7918098869), [review #5](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/5#issuecomment-7918099232). Les preuves de merge et CI post-merge du closeout sont à consigner dans les issues avant leur fermeture effective.
