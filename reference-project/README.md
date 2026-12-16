# Reference Site — Site Template en construction

Phase 02, incrément B (issue #3). Projet autonome, Node.js 22+, aucun accès AEM ni dépendance au générateur. Le package est privé et non publiable. Les métadonnées npm et conventions de version 0.1.0 sont initiales, pas une release.

```bash
npm ci
npm test
npm run validate:site:static
```

Le script retourne un rapport JSON et un exit code non nul en cas d'erreur. Les six manifestes et schemas draft-07 initialisent les contrats déclaratifs. Les 27 composants sont **specified / experimental**, seuls leurs descripteurs ont été inspectés upstream; 19 candidats OOTB et 8 conditionnels. Les catalogues sans artefacts restent vides, pas de fingerprint inventé.

Le seul scope effectivement provisionné dans cet incrément est /conf/reference-site (configuration native ACDL). Les quatre scopes autorisés sont déclarés, mais les filtres content, DAM et XF seront ajoutés avec des ressources réelles. Le binding cq:conf / sling:configRef sera ajouté à la racine de contenu en Phase 03. Aucun mode d'import explicite ou POM non validé n'est choisi avant #5; aucun package utilisable dans AEM à ce stade.

Le modèle DocView est isolé dans scripts/validation/repository-model.mjs : XML namespace-aware, DTD refusée, noms qualifiés canoniques, encodage de noms et propriétés multivaluées/échappées, provenance et ordre des enfants inline. Les types implicites restent Undefined (pas d'inférence JCR), Boolean et Long sont contrôlés, les Long hors plage sûre JS sont conservés exactement, les autres types explicites supportés sont préservés lexicalement. Les namespaces inconnus, références binaires, formes spéciales .dir/.binary, ordering-only nodes et formats non supportés échouent explicitement; compléter avant introduction des artefacts concernés. L'ordre global entre fichiers séparés n'est pas certifié. Le contrôle des types de nœuds et de la sémantique JCR relève du validateur natif. Ajv valide les schemas, saxes parse XML; aucune réimplémentation de JCR. Pas encore de validation FileVault native, L2, L3, assets binaires, import modes, mappings, contrôle des node types ni certification G1. Les commandes L2/L3 ne seront exposées qu'une fois implémentées. `validate:site` ne couvre que le socle L1 à ce stade.

Versions npm verrouillées et intégrités issues des métadonnées de lockfiles publics (npm/cli blob 28828eb12989b60e8b300e9f52223de6ad8894fa, Core Components 2.33.0 content/package-lock.json blob 14f2781e9ab970e073c903a00e0009834f8779b2, jsdom commit 9ee247c02ae693a29eff4ecd1f610b313d62790b); uniquement métadonnées de résolution, aucune dépendance à ces repos au build. CI exécute les mêmes commandes. L'installation initiale nécessite npm registry; les tests ne font pas d'appel réseau.

Prochain jalon : revue de sortie Phase 02 après validation CI. Compléter les formes DocView réellement nécessaires à la Vertical Slice (p. ex. placeholders d'ordre et mappings), puis enrichir L2 avec les vrais artefacts en Phase 03. Le modèle ne constitue pas un parseur universel FileVault. #5 pour Maven et validation de package, #6 pour runtime, #4 pour thème, #7 pour tooling de livraison.

### Références de sérialisation

Contrats inspectés dans [Apache Jackrabbit FileVault, commit db9ad637](https://github.com/apache/jackrabbit-filevault/tree/db9ad637990df79324a27c4a48342a36e03271bc), `vault-core/src/main/java/org/apache/jackrabbit/vault/util/DocViewProperty2.java` (blob d800d7095dab43c8ad0684cbb5c62a5857054f71) et `PlatformNameFormat.java` (blob 7713cf384b07e1e82e5925d83c21fedbdd0d2322). Implémentation JS originale et fixtures synthétiques; aucune dépendance à ces sources lors des tests. Cette inspection n'est pas une équivalence démontrée avec toutes les versions FileVault.
