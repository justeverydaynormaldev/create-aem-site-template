# Gouvernance GitHub

Trunk-based : branches courtes, Issues et PR liées (Closes #n), squash merge, suppression des branches, pas de develop permanent. Le mainteneur conserve la décision de merge. Aucune approbation externe obligatoire pour un mainteneur solo. Les dépendances passent par le même CI.

## Repository existant

Le repository privé est créé. Ne pas relancer de création. Le bootstrap suivant est un outil de fondation historique, ciblé sur l'identité privée actuelle; ne pas le relancer sans évaluation, ni le réutiliser après renommage/passage public sans réévaluation (#20). Depuis un clone dédié, si nécessaire et explicitement autorisé :

```bash
gh auth status
python3 scripts/bootstrap_github.py --configure
```

Le script vérifie compte, visibilité et remote, configure les settings, crée les labels/milestones manquants et complète les Issues existantes correspondant au backlog (ajout de labels sans retrait, milestone uniquement si absent). Les titres et contenus existants ne sont pas écrasés. Il ne modifie pas les Projects ni les Rulesets.

## Project natif

[Project #1](https://github.com/users/justeverydaynormaldev/projects/1) est fourni par le mainteneur. Vérifier visibilité privée et association au repository; le connecteur ne permet pas de confirmer ces settings.

Dans le Project : Workflows → Auto-add to project (si disponible), repository cible, filtre `is:issue is:open`; activer le workflow. Ajouter aussi les Issues déjà créées, car l'auto-add n'est pas nécessairement rétroactif. Utiliser les workflows natifs pour passer les Issues fermées et PR mergées à Done, et rouvertes à Todo. Vues Table (Backlog), Board (Status), Roadmap au besoin.

Alternative CLI explicite, avec scope project :

```bash
gh auth refresh -s project
gh project link 1 --owner justeverydaynormaldev --repo aem-site-template-archetype
gh issue list --repo justeverydaynormaldev/aem-site-template-archetype --state open --limit 100 --json url --jq '.[].url' |
while IFS= read -r url; do
  gh project item-add 1 --owner justeverydaynormaldev --url "$url"
done
```

Ne pas recréer un Project. Vérifier la liste réelle et la visibilité avant d'ajouter des éléments.

## Rulesets et sécurité

Après le premier CI vert, Settings → Rules → Rulesets, importer github/main-ruleset.json ou appliquer les règles équivalentes. Vérifier le nom réel du check foundation avant de rendre obligatoire. PR requise, force-push/suppression main interdits, résolution des conversations, zéro approbation obligatoire pour mainteneur solo. Les Rulesets privés dépendent du plan; ne pas rendre le repo public pour contourner une restriction.

### Limitation actuelle : repository privé

L'interface GitHub confirme que les Rulesets ne seront pas enforced avec la configuration actuelle. Ne pas créer un Ruleset inopérant ni changer de plan/visibilité pour contourner la limite. Le passage public prévu par la baseline produit répond à un objectif de distribution/validation, pas à ce contournement; il requiert le Public Readiness Gate (#10) et une autorisation explicite. Conserver github/main-ruleset.json comme configuration cible. Aucun contrôle serveur n'est revendiqué. Chaque changement significatif passe par une branche et une PR liée à une Issue; vérifier le CI foundation et la résolution des conversations avant squash merge autorisé par le mainteneur. Aucun push direct sur main ni force push. Réévaluer l'enforcement lors d'un changement de plan ou de visibilité décidé explicitement. Après passage public, vérifier l'état des Rulesets, l'interdiction de force-push/suppression main, les checks obligatoires réellement appliqués, les conversations, permissions, pratiques de review et protections de sécurité; ne pas revendiquer de protection non vérifiée.

### Sécurité vérifiée en phase 0

Capture du mainteneur : Dependency graph, Dependabot alerts, security updates et grouped security updates activés. Version updates via .github/dependabot.yml (GitHub Actions), runner GitHub standard. Malware alerts désactivées à la capture; activation recommandée, non bloquante. Automatic dependency submission désactivée, à réévaluer avec Maven/NPM; aucune règle auto-triage. Secret Scanning, Push Protection et Code Scanning non affichés dans la configuration fournie : ne pas revendiquer de couverture. Réévaluer CodeQL avec le langage et le plan appropriés. Aucun secret dans Git.

La PR #14 a été mergée avec succès; sa branche de travail n'existe plus et le CI post-merge #10 est vert. La suppression automatique est configurée par le bootstrap; le connecteur ne permet pas de lire directement ce setting.

## Delivery et publication

Appliquer l'approche [Refactoring-first et convergence](vision.md) : PR ciblées, validations comportementales proportionnées, suppression des vestiges et revue de preuves. Évaluer #51 en priorité de manière bornée (AUTONOMOUS_PHASE, fallback manuel, revue, CI pré/post-merge, arrêts sur décision/risque/Exit Review), sans modifier la gouvernance actuelle ni activer un mode par cette baseline. Pas d'orchestrateur central.

Le [Public Readiness Gate](roadmap.md#public-readiness-gate--10) précède l'exposition publique puis la validation runtime AEM. Auditer notamment historique, Issues, PR, logs Actions, artefacts, secrets, droits et références confidentielles. Le Project privé et les référentiels privés restent indépendants; ne pas les rendre publics implicitement. Visibilité du repository, release GitHub, publication npm et déploiement AEM requièrent des accords distincts.

## Automatisation et releases

CI de phase 0 sur PR/push main; Dependabot surveille GitHub Actions. Ajouter npm et Maven lorsque les manifestes existent. .github/release.yml configure les notes automatiques, mais ne crée aucune release. Build/release workflows au MVP; aucune publication implicite. Les projets générés possèdent leurs propres workflows.

.github/ contient la configuration consommée automatiquement; github/ contient les données à appliquer via CLI/UI. [Checklist](provisioning.md).

## Références
- https://cli.github.com/manual/gh_project
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets
- https://docs.github.com/en/code-security/concepts/supply-chain-security/about-the-dependabot-yml-file
