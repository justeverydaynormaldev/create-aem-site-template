# Checklist — Repository Foundation (v0.0.1)

Source de suivi : ce document et [l'Issue de fondation #1](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/1). Le Project opérationnel est [Create AEM Site Template #1](https://github.com/users/justeverydaynormaldev/projects/1).

Cette checklist conserve les preuves de la Repository Foundation historique, alors réalisée sous le nom `aem-site-template-archetype`. Le repository et le Project existants ont été renommés en `create-aem-site-template` et Create AEM Site Template respectivement; voir [Gouvernance GitHub](github.md) pour leur configuration actuelle. La baseline et le séquencement actuels sont dans [Vision](vision.md) et [Roadmap](roadmap.md). Aucun nouveau provisioning de repository/Project. Les preuves de création, labels, milestones et issues ci-dessous sont historiques; le bootstrap et ses données redondantes sont retirés dans #20. Le backlog opérationnel et les métadonnées restent dans GitHub, et `github/main-ruleset.json` demeure la configuration cible.

## Phase 1 — Initialisation

- [x] Repository privé créé : justeverydaynormaldev/aem-site-template-archetype.
- [x] Branche main et README initial vérifiés; accès Read/Write/Admin confirmé via connecteur.
- [x] URL du Project #1 transmise par le mainteneur.
- [x] Visibilité privée et association Project/repository : étape 5 confirmée par le mainteneur (non vérifiable via connecteur).

## Phase 2 — Fondation versionnée

- [x] Vision produit, ADR et roadmap définis.
- [x] Configuration CI, Dependabot (Actions), Issue Forms, PR template, release notes, Copilot, labels et milestones déclaratifs préparés.
- [x] Premier run [Foundation CI #1](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49031030990) terminé avec succès sur le commit de fondation. Les prochains changements restent soumis à CI.
- [x] 11 Issues natives créées : [#1 — Foundation](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/1), [#2 — Projet généré idéal](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/2), [backlog complet](https://github.com/justeverydaynormaldev/create-aem-site-template/issues).
- [x] Bootstrap CLI exécuté par le mainteneur; labels et milestones des 11 Issues et stratégie squash-only vérifiés via connecteur le 13 décembre 2026.
- [x] Ajout des 11 Issues existantes au Project #1 : étape 5 confirmée par le mainteneur (non vérifiable via connecteur).
- [x] Activation des 7 workflows natifs et filtre Auto-add (repository cible, is:issue is:open) confirmés par captures du mainteneur. Auto-close, Auto-archive et workflows de code review désactivés; Auto-add sub-issues et Pull request linked to issue activés.
- [x] [Smoke test #13](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/13) réussi : ajout automatique, Todo initial, fermeture → Done, réouverture → Todo confirmés par le mainteneur. Issue de test fermée définitivement. Les workflows liés aux sub-issues et PR restent à vérifier lors de leur première utilisation.

## Phase 3 — Gouvernance

- [x] Stratégie squash-only et Issues activées vérifiées.
- [x] Suppression de la branche de travail de la [PR #14](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/14) constatée après merge; le setting lui-même n'est pas exposé par le connecteur. [CI post-merge](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49192429304) réussi.
- [x] Limitation Rulesets documentée : capture du mainteneur confirmant que les règles ne seront pas enforced sur ce repository privé avec le plan actuel. Activation différée; github/main-ruleset.json conservé. Gouvernance PR + CI appliquée volontairement, sans enforcement serveur. Ce contrôle reste non satisfait techniquement.
- [x] Sécurité vérifiée par capture : Dependency graph, Dependabot alerts, security updates et grouped security updates activés. Version updates configurées pour GitHub Actions; runner standard. Malware alerts désactivées (activation recommandée mais non bloquante); automatic dependency submission désactivée, auto-triage sans règle. Secret Scanning, Push Protection et Code Scanning non affichés : aucune couverture revendiquée.
- [ ] Licence à décider avant toute distribution publique (reportée au jalon de release, non bloquante pour le développement privé).
- [x] Fondation terminée : [PR #15](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/15) mergée, [CI PR](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49193303180) et [CI post-merge](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49193539734) verts, branche supprimée, Issue #1 clôturée. Aucun tag ni release.

## Phase 4 — MVP

- [x] Orientations D1–D5 revues, D2–D5 acceptées; [conception du Reference Project](reference-project.md) documentée (Issue #2). Le merge de la PR #16 clôture la revue de conception, pas les validations runtime ni les POC.
- [ ] Implémenter et valider Site Foundation, Theme Foundation et packaging.
- [ ] Implémenter le tooling autonome, le générateur et les quality gates offline (voir [D6](adr/0002-offline-first-validation.md)).
- [ ] Public Readiness Gate (#10) : preuves offline, qualité et cohérence, licence/droits, audit contenu/historique/Issues/PR/logs/artefacts/secrets/confidentialité, limites runtime. Passage public autorisé et vérifié (sécurité, enforcement, CI, intégrations) avant #6; prerelease distinctement autorisée.
- [ ] Valider le runtime AEM en sandbox autorisé pendant la bêta (#6), traiter les écarts et compléter les tests.
- [ ] Préparer la release stable v0.1.0, explicitement qualifiée de prototype fonctionnel, après G4 et accord explicite.

Le connecteur GitHub ne fournit pas d'opérations Projects, settings, milestones, création de labels ou Rulesets. Ne pas confondre configuration versionnée et configuration appliquée. Aucune modification à la Factory.
