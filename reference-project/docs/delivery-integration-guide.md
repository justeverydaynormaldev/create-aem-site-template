# Delivery Integration Guide

SF5.3/SF5.4 · G1.14 (L3, source-level) · Phase 07 D

## 1. Périmètre et ownership

**Le Site Template fournit le contenu; la Delivery Platform fournit le delivery.** Le Site Template contient des ressources AEM natives, des racines tenant-local, des conventions d'URLs et des pages 404 éditoriales. Il ne configure ni les domaines ni les couches réseau. Ce guide décrit les résultats attendus du contrat d'intégration pour les profils simples unilingue/multilingue; ce n'est pas une configuration prête à déployer ou une certification AEM.

Le produit, le contenu du tenant et la plateforme ont des lifecycles indépendants. La plateforme peut appliquer manuellement la configuration ou utiliser ses propres outils de génération. Zero Tenant-specific Routing Code ne signifie ni Zero Domain Configuration, ni obligation de partager une vhost/farm. Une configuration spécifique conforme au contrat est acceptable.

Architecture de référence, à adapter à la plateforme :

```text
Client → CDN client (optionnel) → CDN Adobe → Apache / Dispatcher → AEM Publish
```

| Responsabilité | Couche privilégiée / owner |
| --- | --- |
| DNS, TLS, domaines et bindings | Platform Administration |
| Traffic filters/WAF, redirects de domaine, fallback infrastructure | CDN / Platform Team |
| Validation du hostname | CDN / Apache |
| Résolution tenant, normalisation de homepage et rewrite entrant | Apache |
| Filtres de delivery, cache filesystem et invalidation | Dispatcher |
| Résolution de ressources et reverse mapping | Sling |
| Rendu Core Components, Theme et SEO | AEM Publish / Site Team |
| 404 locale, préservation du statut | Apache / Publish |
| Choix de la mise en ligne | Site Owner |

Répartition privilégiée, non prescriptive : choisir une responsabilité unique pour chaque transformation, notamment redirects et rewrites, pour éviter des règles concurrentes ou des boucles. L'infrastructure, son provisioning, les éventuelles configurations génériques et leur validation réelle ne sont pas livrés par ce projet.

## 2. Domain Registry logique

Maintenir, côté plateforme, une source de données commune aux consommateurs CDN, Dispatcher et Sling. L'identité stable est le Tenant ID, pas le domain name, la marque ou l'identité du template. Les données de tenant et de localisation proviennent de `manifests/site-foundation.json` : `tenant.id`, `tenant.contentRoot`, `tenant.damRoot`, `localization.defaultLanguage` et `localization.languages` (id, locale, homeSlug).

Le bloc déclaratif `delivery` du même manifeste décrit la convention produit : `scheme=https`, `languagePrefix=required`, `homepage=language-root`, `pageExtension=.html`, `rootRedirectStatus=302`, `canonicalRedirectStatus=301`. Il ne contient aucun hostname, secret, paramètre de cache, ni propriété Adobe et n'est pas consommé au runtime. La plateforme traduit données et conventions en configuration effective; aucun format de registre Adobe ni septième manifeste n'est imposé.

### Exemples de bindings

Noms de domaine fictifs réservés aux exemples; les bindings ci-dessous représentent des instances simulées et non des sites provisionnés.

| Hostname canonique | Aliases | Tenant ID | publicRoot (racine JCR publique) | Default language | Languages et Home slugs |
| --- | --- | --- | --- | --- | --- |
| `alpha.example` | `www.alpha.example` | `alpha` | `/content/alpha` | en | en-CA / home; fr-CA / accueil |
| `bravo.example` | aucun | `bravo` | `/content/bravo` | fr | fr-CA / accueil |

Pour les profils simples, `publicRoot` désigne la racine de contenu JCR du tenant (`tenant.contentRoot`); son chemin de page public correspondant commence à `/` sur le domaine. Les roots DAM, XF et conf restent distinctes. Plusieurs domaines peuvent viser un tenant ou, selon un contrat compatible à valider, des branches distinctes.

À l'enregistrement d'un binding, vérifier l'unicité des hostnames canoniques et aliases au sein du registre, leur association explicite au tenant, la correspondance de la racine JCR et des langues avec les ressources du site, la présence de la langue par défaut et la validité des Home slugs. Refuser les collisions/ambiguïtés. À la requête, sélectionner le binding depuis un hostname validé avant toute résolution. Un hôte inconnu ou un forwarding non fiable ne doit jamais déterminer un chemin JCR. Aucun fallback vers un autre tenant.

## 3. Mapping entrant et sortant

### Conventions (profils simples)

- HTTPS, hostname canonique, premier segment linguistique même en unilingue, slugs lowercase kebab-case et extension `.html` pour les pages.
- Homepage publique à la racine linguistique avec slash final (`/fr/`), distincte de la Home éditoriale (`/fr/accueil.html` côté repository).
- Le tenant ID et `/content` ne font pas partie des URLs publiques de pages; les ressources techniques et assets suivent un contrat distinct.
- Racine de domaine redirigée temporairement (302) vers la langue par défaut du binding. Aucune sélection par cookie, géolocalisation ou Accept-Language dans cette convention.
- Normalisations canoniques permanentes (301); préserver les query strings autorisées selon la politique de routing/sécurité. Ne pas réinjecter des paramètres non approuvés dans une URL de redirection, ni interpréter une query comme chemin, hostname ou identifiant JCR.

Pipeline logique : binding de domaine valide → classification page / vanity / asset / technique → résolution et filtrage tenant-aware → Publish. Les redirects canoniques s'appliquent à la requête publique originale. Un rewrite interne de la homepage ne repasse pas par la règle de redirect d'une URL publique de Home : pas de boucle.

| Requête publique | Résultat logique attendu (redirect ou cible interne) |
| --- | --- |
| `https://alpha.example/` | 302 → `/en/` |
| `https://alpha.example/en` | 301 → `/en/` |
| `https://alpha.example/fr` | 301 → `/fr/` |
| `https://alpha.example/fr/` | rewrite → `/content/alpha/fr/accueil.html` |
| `https://alpha.example/en/` | rewrite → `/content/alpha/en/home.html` |
| `https://alpha.example/en/home.html` | 301 → `/en/` |
| `https://alpha.example/fr/accueil.html` | 301 → `/fr/` |
| `https://alpha.example/fr/a-propos.html` | rewrite → `/content/alpha/fr/a-propos.html` |
| `https://alpha.example/fr/services.html` | cible logique → `/content/alpha/fr/services.html`; cette page ne fait pas partie du profil simulé |
| `https://alpha.example/en/about.html` | rewrite → `/content/alpha/en/about.html` |
| `https://www.alpha.example/fr/a-propos.html` | 301 → `https://alpha.example/fr/a-propos.html` |
| `https://alpha.example/fr?ref=example` (query autorisée) | 301 → `/fr/?ref=example` |
| `https://bravo.example/` | 302 → `/fr/` |
| `https://bravo.example/fr/` | rewrite → `/content/bravo/fr/accueil.html` |
| `https://bravo.example/fr/a-propos.html` | rewrite → `/content/bravo/fr/a-propos.html` |
| `https://bravo.example/en/` | langue non supportée : ne pas résoudre une page EN; 404 du tenant si applicable |
| `https://unknown.example/fr/` | hôte inconnu : refuser sans résoudre de tenant |
| `https://alpha.example/content/bravo/fr/accueil.html` | accès direct cross-tenant refusé |

Les résultats 301/302 expriment des statuts cibles, non des réponses HTTP observées; un rewrite exprime une transformation interne et ne garantit ni l'existence du contenu publié, ni un statut 200. L'application effective et la politique de query strings restent à vérifier en #6.

Le reverse mapping exprime l'inverse pour une ressource publique du tenant dans son contexte de domaine, y compris hors requête. Exemples :

| Ressource JCR (page, sans extension) | URL publique canonique |
| --- | --- |
| `/content/alpha/en/home` | `https://alpha.example/en/` |
| `/content/alpha/fr/accueil` | `https://alpha.example/fr/` |
| `/content/alpha/en/about` | `https://alpha.example/en/about.html` |
| `/content/alpha/fr/a-propos` | `https://alpha.example/fr/a-propos.html` |
| `/content/bravo/fr/accueil` | `https://bravo.example/fr/` |
| `/content/bravo/fr/a-propos` | `https://bravo.example/fr/a-propos.html` |

Une référence JCR étrangère ou à une ressource non publique ne peut devenir un lien public par substitution aveugle. Une URL externe éditoriale valide reste un littéral distinct du contrat de remapping. Réutiliser la résolution et le mapping natifs au lieu d'altérer les URLs des Core Components après rendu via JavaScript ou un service custom.

### SEO et localisation

Vérifier Navigation, Breadcrumb, Language Navigation, Button, Teaser, Rich Text et List : les liens produits respectent le hostname et les URLs publiques, pas les chemins repository. Canonical et sitemap doivent utiliser les URLs absolues HTTPS du domaine canonique, et le sitemap doit être correct même en génération hors contexte de requête. Hreflang ne présente que les correspondances réellement disponibles; exemple Alpha `/en/about.html` ↔ `/fr/a-propos.html` si l'équivalence est établie, pas une correspondance basée sur le même slug. Bravo unilingue ne doit pas inventer de lien EN. Une page sans correspondance ne doit pas tomber silencieusement sur une autre langue; la racine linguistique appropriée peut servir de fallback selon SF5.5, à vérifier nativement.

Le sitemap public doit exclure les 404, le Showcase non public et les autres ressources non publiques. `hideInNav`, `noindex` et exclusion sitemap sont des intentions distinctes d'un contrôle d'accès; vérifier leurs effets en #6. Aucun Sitemap Generator, Externalizer ou moteur de résolution custom.

## 4. Routes et isolation

Deny by default : la plateforme établit les allowlists nécessaires par classe de ressource; leurs méthodes, extensions, selectors, suffixes, chemins et prérequis sont vérifiés sur le trafic réel avant mise en ligne.

| Classe de ressource | Attendu |
| --- | --- |
| Page publique | Binding et langue valides, cible existante dans la racine publique du tenant; aucune publication implicite |
| `/sitemap.xml` | Routage explicite par domaine, résultat relatif au tenant |
| `/robots.txt` | Route plateforme, comportement selon le domaine |
| DAM | Assets publiés et autorisés de la racine `tenant.damRoot` (ex. `/content/dam/alpha/brand/logo.png`); pas de masquerade générale de DAM comme page, ni d'accès aux assets d'un autre tenant |
| `/etc.clientlibs`, ressources Theme | Routes natives distinctes et précisément allowlistées; ne pas déduire un chemin JCR ou un Theme Package Name du hostname |
| Image Delivery native / Adaptive Image Servlet | Certaines ressources natives peuvent contenir `/content`, selectors ou suffixes techniques; autoriser précisément les routes effectivement requises et tenant-local, sans ouvrir tous les chemins `/content` |
| Conf / code / contenu non public | `/conf`, `/apps`, `/libs`, XF/CF internes et administration non exposés directement comme pages publiques; exposition native spécifique uniquement si nécessaire et explicitement vérifiée |
| Chemin inconnu, malformé, cross-tenant ou route hors allowlist | Refuser l'accès; vérifier la frontière de segment (Alpha ≠ Alpha-legacy), y compris encodages et variantes de path côté plateforme |

Les routes internes nécessaires aux flux de publication/invalidation restent distinctes des routes clientes. Aucune ACL ne découle automatiquement des scopes JCR ou du test de résolution. Restreindre forwarding et provenance aux frontières réseau; si un CDN client est utilisé, coordonner Host, X-Forwarded-Host et vérification de provenance X-AEM-Edge-Key conformément au contrat Adobe applicable, côté plateforme uniquement. Ne jamais stocker de secrets ou de certificats dans le Site Template.

### Vanity URLs & collisions

Vanity URLs author-managed : elles peuvent ne pas comporter de préfixe linguistique. La plateforme doit prévenir les collisions avec routes canoniques/techniques et entre bindings ambigus; conserver le mode de redirect configuré. Le cas d'un même chemin vanity (ex. `/promo`) sur Alpha et Bravo vers deux pages différentes est un POC domain-scoped distinct, non garanti par le support natif vanity seul. Détecter les ambiguïtés; ne pas livrer de résolveur custom.

## 5. Cache, publication et invalidation

La séparation des espaces de contenu permet des identités logiques de cache distinctes, sans certifier leur implémentation. Exemple de comparaison des clés attendues, pour des pages publiques non personnalisées :

| Requête | Identité logique CDN (exemple host + URL publique) | Cible après rewrite, candidate cache Dispatcher |
| --- | --- | --- |
| `https://alpha.example/fr/` | `alpha.example/fr/` | `/content/alpha/fr/accueil.html` |
| `https://bravo.example/fr/` | `bravo.example/fr/` | `/content/bravo/fr/accueil.html` |
| `https://alpha.example/fr/a-propos.html` | `alpha.example/fr/a-propos.html` | `/content/alpha/fr/a-propos.html` |
| `https://bravo.example/fr/a-propos.html` | `bravo.example/fr/a-propos.html` | `/content/bravo/fr/a-propos.html` |

Un cache key exact basé uniquement sur le path public provoquerait une collision Alpha/Bravo au CDN. Préférer les paths Dispatcher alignés repository après rewrite; vérifier que le choix de vhost/farm et les mécanismes de cache conservent l'isolation effective. Si plusieurs domaines partagent la même racine mais produisent un rendu ou SEO distinct, isoler aussi la représentation par domaine ou bypasser le cache. Les politiques de query strings, variation de représentation et headers doivent rester cohérentes entre les couches; cette table n'impose pas un format ni une configuration réelle de cache key.

Pas de cache partagé de réponses authentifiées ou personnalisées par défaut. TTL modéré pour HTML/sitemap, élevé pour CSS/JS/assets versionnés, contrôlé pour redirects permanents, faible ou nul pour redirects temporaires/404; aucun cache durable de 5xx. Les valeurs numériques et le traitement des queries appartiennent à la plateforme. Coordonner headers CDN et règles Dispatcher.

Publication/dépublication natives : distinguer invalidation Dispatcher de purge/expiration CDN. Vérifier les dépendances XF, CF et assets, et que la publication d'Alpha n'invalide pas inutilement Bravo. Ne pas garantir une mise en ligne instantanée. Ce guide ne livre aucune implémentation de cache/invalidation.

## 6. Content Errors vs Infrastructure Errors

Le Site Template fournit une page éditoriale `errors/404` par langue, template error-page (sans Header/Footer XF), lien vers la Home locale. Pour une requête inexistante d'un domaine connu, la sélection logique utilise la langue reconnue ou la langue par défaut (ex. Alpha FR → `/content/alpha/fr/errors/404`, Bravo → `/content/bravo/fr/errors/404`). La plateforme doit conserver l'URL demandée et le statut HTTP 404 tout en rendant la page; pas de redirect vers une page 200 (soft 404). L'accès direct à la page éditoriale est distinct et peut retourner 200. Éviter les boucles; si la page manque ou le domaine est inconnu, fournir le fallback approprié sans fuite vers un autre tenant.

| Situation | Responsabilité et statut visé |
| --- | --- |
| Entrée invalide | Plateforme, 400 si applicable |
| Accès interdit | Sécurité plateforme, 403 si applicable |
| Ressource absente | 404, contenu localisé si disponible |
| Rate limit | Plateforme, 429 |
| Erreur plateforme | 500; conserver le statut réel |
| Origine indisponible / timeout | Fallback infrastructure, 502/503/504 selon la cause; conserver le statut réel |

Premier POC : Apache ErrorDocument/DispatcherPassError, résolution dynamique tenant/langue à démontrer. Fallback infrastructure autonome de l'origine AEM et de ses assets, initialement générique côté plateforme, personnalisation par domaine ultérieure. Config Pipeline CDN et hébergement autonome restent à étudier. Aucun Error Handler custom dans le ZIP.

## 7. Onboarding et vérification avant Go Live

| Étape | Owner | Résultat attendu |
| --- | --- | --- |
| Create Site | Site Administrator | Tenant ID, racines, remapping et binding Theme vérifiés |
| Customize & Publish | Site Team | Contenu et ressources natives prêtes à rendre; langues et pages d'erreur disponibles |
| Register Domain Binding | Platform Team | Tenant explicite, hostname canonique/aliases et profil vérifiés; aucune collision du registre |
| DNS/TLS et Apply Delivery Configuration | Platform Team | Domaines, sécurité, routes, redirects, cache et fallback configurés en plateforme |
| Validate Delivery | Platform/Site Team | Vérifier réellement la matrice de contrôle ci-dessous; documenter les écarts |
| Go Live | Site Owner | Approbation explicite du scope validé |

Contrôles à effectuer sur la plateforme réelle (#6, POC selon périmètre) :

- Host inconnu, aliases, requêtes cross-tenant, chemins non canoniques, traversées/encodages, méthodes et selectors/suffixes interdits; ne pas assimiler un test de chemin offline à une preuve ACL.
- Racine, langues supportées/absentes, Home sans boucle, liens sortants natifs et SEO (sitemap, canonical, hreflang, robots); statut des redirects et conservation contrôlée des queries.
- Assets, renditions et ressources techniques réellement nécessaires; vérification du rendu Core/Theme et du binding.
- Tests de séparation cache Alpha/Bravo, réponses authentifiées/personnalisées, publication/dépublication et dépendances, comportements CDN et Dispatcher.
- 404 locale authentique (URL et statut conservés), absence de fuite, résilience aux erreurs infrastructure et fallback sans origine lorsque revendiqué.
- Observabilité native : hostname/tenant, path, statut, HIT/MISS/bypass, latence, corrélation de requêtes et résultat traffic filters selon disponibilité. Aucun collecteur/service custom exigé.

L'onboarding est une démarche opérationnelle du Site Owner et de la plateforme, pas une commande de l'initializer. L'adoption d'une évolution de Site Foundation ou Theme/Delivery reste explicite; le renommage, la migration entre tenants et le rollback coordonné contenu/thème/delivery sont des workflows distincts. La restauration du code/ZIP ne restaure pas automatiquement le contenu ni le cache.

## 8. Validation source-level et travaux différés

`node --test tests/site/delivery-contract.test.mjs` permet d'exécuter les 22 tests ciblés; `npm test` est le quality gate existant pour les fixtures Delivery Contract G1.14. La suite offline réutilise le graphe normalisé des artefacts réels, le simulateur de provisioning in-memory et les fixtures de sélection de profil. Elle définit des exemples de bindings fictifs Alpha EN/FR et Bravo FR, avec résultats attendus indépendants de la logique de simulation, pour tester résolution de domaine, mapping entrant/sortant, normalisations, références, routes techniques et collisions logiques (dont clés de cache). Le modèle utilise uniquement des hostnames, paths et queries déjà normalisés/validés pour les fixtures; les formes ambiguës sont refusées, sans prétendre analyser ou décoder une requête HTTP réelle. Les probes de cache excluent les queries à titre conservateur, sans imposer cette politique à la plateforme. Elle ne matérialise pas de site, de configuration ou de payload généré; le harness est réservé aux tests, jamais un moteur de delivery runtime ou un générateur de configuration.

| Stage / chantier | Limites et vérifications restantes |
| --- | --- |
| #3 / L1–L3 | Contrats et preuves source-level. Aucun trafic HTTP ni moteur Sling/Dispatcher/CDN/ACL invoqué; ne pas requalifier le rapport de provisioning comme preuve delivery réelle. |
| #5 / package-level | Assemblage FileVault, conformité et parité du ZIP livré, exclusions de contenu et de tooling non runtime. |
| #8 / initializer | Génération effective et déterministe des profils/identités. Pas de Domain Registry, provisioner ou routage runtime créé par l'initializer. |
| #9 / integrated verification | Réexécution intégrée des quality gates, matrice des projets générés et build/validation de bout en bout. |
| #6 / runtime (G4) | Quick Site Creation, isolation/permissions réelles, support natif des bindings, routing, SEO, cache/invalidation, accès, 404/statuts, sécurité, observabilité et thème. Périmètre runtime revendiqué bloquant stable, pas première bêta. |
| POC distincts | Multi-market/MSM (domaines par marché privilégiés, alternatives à évaluer, language-masters non publics), vanity domain-scoped, configuration générique Dispatcher/CDN et fallback infrastructure/CDN client selon environnement; migration/upgrade et rollback futurs distincts. Aucun support runtime du POC certifié ni bloquant bêta si non revendiqué. |

Aucune configuration Dispatcher/CDN/Sling déployable, IaC, backend, middleware, proxy dans AEM ni script de provisioning n'est ajouté.
