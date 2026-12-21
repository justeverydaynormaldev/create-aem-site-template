# Theme & Packaging — Batch C evidence

## Statut et provenance

Dossier de preuves techniques proposé à la review humaine de #4/#5; il ne vaut ni acceptation finale, ni fermeture d'issue, ni autorisation d'amorcer les handoffs. Les exécutions locales ci-dessous portent sur le Reference Project au commit `9e45b9725364ebb10f806d1291ba9b4f7b2a5254` (branche `copilot/batch-c-packaging-acceptance`). Les rapports locaux indiquent ce SHA comme source; les ZIP et rapports sous `reference-project/dist/` sont des sorties ignorées, non versionnées et non publiées.

La CI Foundation #175, run `50823800337`, cible ce même SHA et a le statut `action_required` (approbation requise). Aucune approbation ni exécution n'a été demandée. Son rapport d'artefact GitHub n'est donc pas disponible; les validations locales documentées ne se substituent pas à ce gate.

## Exécution des neuf sélections

Commande commune : `npm run build [-- --profile essential|starter --language en|fr|en-fr [--showcase]]`, puis `node scripts/verify-package-report.mjs` avec les mêmes options. Le défaut sans argument reste Starter EN/FR sans Showcase, dans `dist/`; les autres sélections et rapports sont isolés dans `dist/profiles/<profil>-<langue>[-showcase]/`. Les neuf packages ont été reconstruits avec succès et chaque paire ZIP/rapport a passé le vérificateur de parité du thème et du SHA-256.

| Sélection | ZIP (octets) | SHA-256 | Pages éditoriales / 404 / XF masters | Originaux / CF / modèles CF / pages Showcase |
| --- | ---: | --- | --- | --- |
| Starter EN/FR, défaut, sans Showcase | 105 836 | `af602374a9fc3bb9feb46a95abc42d28b8c76ebc3cd1806f4fc4a372db78b93e` | 4 / 2 / 6 | 5 / 0 / 1 / 0 |
| Essential EN, sans Showcase | 84 046 | `845c1923d7bbc258ed22703460b2a3f2001309e85b55fd7f70521abfd83f879c` | 1 / 1 / 2 | 1 / 0 / 0 / 0 |
| Essential FR, sans Showcase | 84 197 | `caa8a8fd4c7765032b341134e240453988c2ff200d988bdc6355cce07f373fc1` | 1 / 1 / 2 | 1 / 0 / 0 / 0 |
| Essential EN/FR, sans Showcase | 88 406 | `ce89aec764ea5870bd0e497e849d764200989e89d572e2060ebf5ea1db7cb448` | 2 / 2 / 4 | 1 / 0 / 0 / 0 |
| Starter EN, sans Showcase | 95 302 | `f3bef0a20385d56dd1f327c00e4c217ab455f1e41e0e50fa62685db5adf9d7a2` | 2 / 1 / 3 | 4 / 0 / 1 / 0 |
| Starter FR, sans Showcase | 95 697 | `e75d568fcc2783c875d6fe9217e7070e6cfd4d6b7546df33854edb6329c3dcf6` | 2 / 1 / 3 | 4 / 0 / 1 / 0 |
| Starter EN, Showcase | 107 664 | `d49b682975bc59ee7a54dc8b76ad26e529452c91c3ce61faffb7a4c2c5af1631` | 2 / 1 / 3 | 4 / 0 / 1 / 12 |
| Starter FR, Showcase | 108 672 | `208c7246ca06072bf2cfc9747b44c7eeaad9c2305235dfc11ea6a3193d6e7e3d` | 2 / 1 / 3 | 4 / 0 / 1 / 12 |
| Starter EN/FR, Showcase | 130 388 | `9de4b7238a774a061ed6c565487f874362606f9520c3439d9366de9542aa0033` | 4 / 2 / 6 | 5 / 0 / 1 / 24 |

Pour chaque cas, les rapports enregistrent L1 et L2 `passed`, L3 `passed-simulation` sur deux tenants simulés, Adobe Template Builder `2.3.2`, et `BUILD SUCCESS` du plugin FileVault `1.4.0` après exécution des 12 validateurs natifs (dont filtres, DocView, dépendances, doublons UUID, type package et node types). La parité exacte du payload JCR et du filtre ainsi que celle du bundle Theme passent. Les censuses du tableau sont issues du graphe réellement assemblé. La Showcase n'est distribuée que lorsqu'elle est explicitement sélectionnée.

Les trois invocations `node scripts/build-package.mjs --profile essential --language <en|fr|en-fr> --showcase` ont été refusées par prévalidation. Avec un répertoire temporaire isolé, aucune n'a créé de staging ni laissé de sortie du package. Les contrôles ciblés confirment également les options inconnues, valeurs invalides/dupliquées, options sans valeur, chemins dangereux, doublons, symlinks, limites d'archive et octets de payload altérés.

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

Commandes de validation complètes exécutées sur le code livré : `npm test` (423/423), `npm run validate:site` (L1/L2/inventaire/L3 sans issue), `npm run test:lab` (37/37), `npm --prefix theme run typecheck`, `npm run build:theme`. Environnement observé : Node `v24.22.1`, npm `11.19.1`, Java `17.0.21.1`, Maven `3.10.2`; cibles : Node 22, npm 10 et Maven 3.9 (Java 17). Les résultats locaux ne prouvent donc pas l'exécution sur les versions CI ciblées. `npm ci` n'a modifié aucun lockfile ni ajouté de dépendance; il signale trois advisories modérés hérités.

La revue CodeQL n'a détecté aucun langage analysable et n'a donc exécuté aucune analyse; aucun résultat CodeQL positif ou négatif n'est revendiqué. Aucun secret n'a été détecté dans les fichiers modifiés.

## D3, handoffs et revue humaine

La décision D3 ADAPT approuvée dans #82 demeure : Vite watch/build et le Lab sont conservés; l'activation/orchestration live Adobe est différée pour les risques TLS/bind/proxy examinés. Ne pas lancer le proxy. Qualification sécurité et runtime appartiennent à #6; G4 reste bloquant pour la stable. Les chantiers #7, #8, #9 et #10 restent des handoffs, non amorcés par ce dossier. Le contexte des preuves antérieures #63–#81 et des preuves source G1.01–15 est maintenu dans les documents référencés ci-dessus; il ne transforme pas une simulation en preuve runtime.

**À la review humaine :** examiner les preuves locales, le rapport de package par défaut et le run Foundation CI `50823800337` encore `action_required`; approuver le workflow selon la politique du dépôt si souhaité. Aucune clôture de #4/#5, décision d'acceptation finale, merge, release, publication ou opération AEM n'est revendiquée ici.
