# ADR-0001 — Archetype autonome, Native First

Statut : accepté comme orientation de phase 0.

## Contexte
Le précédent projet explorait la génération de design par IA. Le nouveau mandat est le scaffolding déterministe d'un projet standardisé, pas l'automatisation du design.

## Décision
Nouveau repository indépendant. Ne pas modifier, archiver ou migrer automatiquement AEM Site Factory. Concevoir un Site Template original, conforme aux contrats Adobe, sans clone, pin ou patch du Standard Site Template. Maintenir les dépendances de build légitimes avec des versions maîtrisées. GitHub est la plateforme de gestion du produit et une partie des configurations sera embarquée dans chaque projet généré. Copilot est facultatif. Construire et tester le projet de référence avant le générateur.

## Conséquences
La compatibilité Adobe doit être vérifiée par tests de contrat et runtime, pas par identité avec un upstream. Projects, Rulesets, sécurité et permissions dépendent du plan et des accès; les fichiers déclaratifs ne les activent pas seuls. Les projets générés possèdent leur cycle de vie. Thèmes mutualisés et variants multiples restent des décisions futures.
