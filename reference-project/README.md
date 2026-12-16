# Reference Site — Site Template en construction

Phase 03, incrément A (issue #3). Projet autonome, Node.js 22+, aucun accès AEM ni dépendance au générateur. Le package est privé et non publiable. Les métadonnées npm et conventions de version 0.1.0 sont initiales, pas une release.

```bash
npm ci
npm test
npm run validate:site
```

Le script retourne un rapport JSON et un exit code non nul en cas d'erreur. Les six manifestes et schemas draft-07 initialisent les contrats déclaratifs. Les 27 composants restent experimental; les huit utilisés par cet incrément sont implemented, les autres specified, seuls leurs descripteurs ont été inspectés upstream; 19 candidats OOTB et 8 conditionnels. Les catalogues sans artefacts restent vides, pas de fingerprint inventé.

Trois scopes livrés et filtrés : /conf/reference-site, /content/reference-site et /content/experience-fragments/reference-site. Binding ACDL/tenant-root présent. DAM reste à introduire en incrément B avec un vrai média original et sa provenance. Pas de POM ni de package AEM utilisable avant #5.

Le modèle DocView est isolé dans scripts/validation/repository-model.mjs : XML namespace-aware, DTD refusée, noms qualifiés canoniques, encodage de noms et propriétés multivaluées/échappées, provenance et ordre des enfants inline. Les types implicites restent Undefined (pas d'inférence JCR), Boolean et Long sont contrôlés, les Long hors plage sûre JS sont conservés exactement, les autres types explicites supportés sont préservés lexicalement. Les namespaces inconnus, références binaires, formes spéciales .dir/.binary, ordering-only nodes et formats non supportés échouent explicitement; compléter avant introduction des artefacts concernés. L'ordre global entre fichiers séparés n'est pas certifié. Le contrôle des types de nœuds et de la sémantique JCR relève du validateur natif. Ajv valide les schemas, saxes parse XML; aucune réimplémentation de JCR. L2 initial : références locales, templates, policies, fingerprints, styles, types natifs et présence des XF localisés. Pas de L3, validation native FileVault package-level, résolution effective des policies ou certification G1.

Versions npm verrouillées et intégrités issues des métadonnées de lockfiles publics (npm/cli blob 28828eb12989b60e8b300e9f52223de6ad8894fa, Core Components 2.33.0 content/package-lock.json blob 14f2781e9ab970e073c903a00e0009834f8779b2, jsdom commit 9ee247c02ae693a29eff4ecd1f610b313d62790b); uniquement métadonnées de résolution, aucune dépendance à ces repos au build. CI exécute les mêmes commandes. L'installation initiale nécessite npm registry; les tests ne font pas d'appel réseau.

Prochain incrément B : DAM, Image, Hero Teaser et composition éditoriale; compléter les policies et mappings nécessaires, les contrats de types et les fixtures. Pas de clôture Phase 03 avant la tranche complète.

### Références de sérialisation

Contrats inspectés dans [Apache Jackrabbit FileVault, commit db9ad637](https://github.com/apache/jackrabbit-filevault/tree/db9ad637990df79324a27c4a48342a36e03271bc), `vault-core/src/main/java/org/apache/jackrabbit/vault/util/DocViewProperty2.java` (blob d800d7095dab43c8ad0684cbb5c62a5857054f71) et `PlatformNameFormat.java` (blob 7713cf384b07e1e82e5925d83c21fedbdd0d2322). Implémentation JS originale et fixtures synthétiques; aucune dépendance à ces sources lors des tests. Cette inspection n'est pas une équivalence démontrée avec toutes les versions FileVault.

## Vertical Slice A — périmètre

Deux types (`standard-page`, `experience-fragments-base`), trois templates (`home-page`, `experience-fragments-header`, `experience-fragments-footer`), quatre variations XF localisées et deux Home EN/FR. Les pages actuelles contiennent Title et Text; le squelette initial Home contient Teaser Featured et section Container, sans image ni lien fictif. Le shell standard utilise `root/header/main/footer`. Les allowlists de cet incrément sont volontairement partielles, à compléter en phases 04/05 selon SF2.2. Page policy promotional par classe native; ID numérique stable 100070001 alloué à Teaser Featured, non recyclable. La policy native XF Page est une dépendance plateforme, pas un 28e Core Component. Fingerprint SHA-256 de la représentation canonique du sous-arbre inline (propriétés triées, types, cardinalité, ordre enfants conservés). Pas de normalisation aveugle des références. Les valeurs de policy et les mappings descendants ne sont pas certifiés à l'exécution.
