# AEM Site Template Archetype

> Repository Foundation v0.0.1 terminée. MVP v0.1.0 en conception; aucun générateur ni Site Template opérationnel à ce stade.

Archetype déterministe pour initialiser des projets autonomes de Site Templates et Site Themes natifs AEM, prêts à développer, builder et livrer. **AEM Native First · GitHub Native First · AI-ready, not AI-driven.**

## Vision

Le produit est le projet généré : structure, conventions, outils et quality gates intégrés. Le générateur intervient uniquement à l'initialisation. Le projet généré ne dépend ni de l'archetype ni d'un orchestrateur central pour évoluer.

Le Standard Site Template Adobe est une référence d'architecture, jamais une dépendance, un fork ou une source à télécharger au build. Notre implémentation est originale; les contrats des builders Adobe et les Core Components natifs restent la cible. Aucun design de marque imposé, aucune génération de design par IA.

[Reference Project — conception](docs/reference-project.md) · [Vision](docs/vision.md) · [Roadmap](docs/roadmap.md) · [ADR](docs/adr/0001-architecture.md) · [Gouvernance GitHub](docs/github.md) · [Checklist de provisioning](docs/provisioning.md) · [GitHub Project](https://github.com/users/justeverydaynormaldev/projects/1).

## Validation locale

```bash
python3 scripts/check_foundation.py
python3 -m unittest discover -s tests
```

Le repository existe déjà. Pour compléter sa configuration, suivre la checklist et le guide GitHub. Aucune publication npm ni déploiement AEM; licence à décider avant distribution.

## Definition of Done — v0.0.1

- Repository privé, CI et gouvernance GitHub vérifiées.
- Vision, ADR, conventions, backlog et milestones documentés.
- Project lié et protections main configurées si le plan le permet.
- Aucun générateur ni promesse de compatibilité runtime AEM.

Le MVP commence par la conception et l'implémentation manuelle du **Reference Project**, avant l'automatisation de sa génération.
