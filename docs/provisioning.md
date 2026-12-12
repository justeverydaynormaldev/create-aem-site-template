# Checklist — Repository Foundation (v0.0.1)

Source de suivi : ce document et l'Issue de fondation. Le Project opérationnel est [AEM Site Template Archetype #1](https://github.com/users/justeverydaynormaldev/projects/1).

## Phase 1 — Initialisation

- [x] Repository privé créé : justeverydaynormaldev/aem-site-template-archetype.
- [x] Branche main et README initial vérifiés; accès Read/Write/Admin confirmé via connecteur.
- [x] URL du Project #1 transmise par le mainteneur.
- [ ] Vérifier visibilité privée et association Project/repository (UI, non vérifiables via connecteur).

## Phase 2 — Fondation versionnée

- [x] Vision produit, ADR et roadmap définis.
- [x] Configuration CI, Dependabot (Actions), Issue Forms, PR template, release notes, Copilot, labels et milestones déclaratifs préparés.
- [ ] Vérifier le premier run Foundation CI sur main.
- [ ] Créer/contrôler les 11 Issues natives et leurs références.
- [ ] Appliquer les labels, milestones et settings du repository via CLI ou UI.
- [ ] Ajouter les Issues existantes au Project #1 et activer les workflows natifs.

## Phase 3 — Gouvernance

- [ ] Vérifier la stratégie squash-only, suppression des branches et issues activées.
- [ ] Activer les Rulesets après CI vert, si le plan le permet.
- [ ] Vérifier les fonctions de sécurité accessibles et documenter les limitations.
- [ ] Confirmer la licence avant toute distribution publique.
- [ ] Valider la sortie v0.0.1 et clôturer l'Issue de fondation.

## Phase 4 — MVP

- [ ] Concevoir manuellement le projet généré idéal (Issue dédiée), avant le générateur.
- [ ] Implémenter et valider Site Foundation, Theme Foundation et packaging.
- [ ] Valider le runtime AEM en sandbox autorisé.
- [ ] Implémenter le générateur, les quality gates et le tooling autonome.
- [ ] Préparer une release uniquement après accord explicite.

Le connecteur GitHub ne fournit pas d'opérations Projects, settings, milestones, création de labels ou Rulesets. Ne pas confondre configuration versionnée et configuration appliquée. Aucune modification à la Factory.
