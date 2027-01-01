# Licences et actifs

Le Reference Project, le projet généré et son thème sont sous MIT pour les
contributions et actifs originaux uniquement. Attribution : `Copyright (c) 2026
Everyday Normal Dev`. Les licences et notices de tiers ne sont pas modifiées.
Le fichier `LICENSE` est distribué à la racine du projet et du thème, dans les
sources du thème et dans son ZIP compilé sous `resources/LICENSE`. Pour le
package Site natif, le build transmet le texte exact à la propriété
`licenseNotice` de `META-INF/vault/definition/.content.xml`, métadonnée de
package FileVault hors du contenu JCR. Ce champ personnalisé est généré par
FileVault Package Maven Plugin 1.4.0 via `packageDefinitionProperties`; le
contrat FileVault permet des propriétés de définition supplémentaires. Le
fichier canonique se termine sans saut de ligne final, afin que le plugin
Maven préserve exactement ses octets dans la propriété de métadonnées. Le
builder Adobe Site Template 2.3.2 conserve le `site.zip` dans l'archive native
externe. Le ZIP Site détaché n'est pas déclaré distribuable indépendamment.
Cette vérification est hors runtime AEM : l'import et l'affichage de cette
métadonnée par le gestionnaire de packages ne sont pas validés sur AEM.

## Actifs originaux

Les cinq médias du catalogue sont des originaux sans contenu tiers incorporé.
Les droits de distribution du propriétaire sont acceptés; cela n'autorise pas
l'exposition publique. Celle-ci reste NO-GO jusqu'à l'acceptation PR-B et une
décision distincte. Les checksums sont recalculés sur les originaux par la
validation L1 et inscrits dans `manifests/asset-catalog.json`.

| Actif | Origine documentée | SHA-256 | Destination |
| --- | --- | --- | --- |
| `brand/logo.png` | Marque géométrique procédurale, `scripts/create_reference_media.py` | `780a7819ea57275787619bdf5c13f0acb55601f5ccb9ad70d235472a409bf6f5` | DAM Essential et Starter |
| `images/shared/hero.jpg` | Illustration géométrique procédurale originale | `baa4c107fcb4cfd6ccc34a4fe5338a12622f6cb075dd4103d6eaa1ddba007e53` | DAM Starter |
| `images/shared/editorial.jpg` | Illustration géométrique procédurale originale | `282bf08db247e24a327181e0aa7b5cb715db2c72d62662bd34e26d6b095c0654` | DAM Starter |
| `documents/en/sample.pdf` | PDF éditorial original, `scripts/create_reference_media.py` | `06d48c3438e5ef5c4225eabcedc33faf189b616d7b41ff9138d3413c1606aa83` | DAM Starter |
| `documents/fr/sample.pdf` | PDF éditorial original, `scripts/create_reference_media.py` | `9181b213959c70fdeeef9239568d9d1e16336334fdb5a2d1c33b2acb4ca2e686` | DAM Starter |

Les trois fichiers de `lab/fixtures/assets/` sont des copies byte-for-byte du
Hero et des deux PDF; leurs sources et checksums sont consignés dans
`lab/fixtures/assets/README.md`. Le Lab les sert uniquement comme fixtures
locales; ils ne sont pas inclus dans les ZIP Adobe. Les cinq checksums et les
fichiers JCR restent ceux du baseline.

## Dépendances distribuées et outils de build

Le tarball local de l'initializer bundle sept packages runtime avec les versions
et licences ci-dessous. Les versions et URL/intégrités npm sont dans
`initializer/package-lock.json`; les fichiers de licence originaux sont
préservés dans le tarball. `saxes` ne publie pas son fichier amont dans son
tarball; le texte complet de sa licence amont `v6.0.0` est donc fourni dans
`initializer/THIRD-PARTY-NOTICES.md`.

| Package runtime de l'initializer | Version | SPDX | Notice |
| --- | ---: | --- | --- |
| `ajv` | 8.20.0 | MIT | `node_modules/ajv/LICENSE` |
| `fast-deep-equal` | 3.1.3 | MIT | `node_modules/fast-deep-equal/LICENSE` |
| `fast-uri` | 3.1.9 | BSD-3-Clause | `node_modules/fast-uri/LICENSE` |
| `json-schema-traverse` | 1.0.0 | MIT | `node_modules/json-schema-traverse/LICENSE` |
| `require-from-string` | 2.0.2 | MIT | `node_modules/require-from-string/license` |
| `saxes` | 6.0.0 | ISC | `initializer/THIRD-PARTY-NOTICES.md` |
| `xmlchars` | 2.2.0 | MIT | `node_modules/xmlchars/LICENSE` |

Les neuf packages suivants ont dix entrées dans les lockfiles de développement
du Reference Project et du thème; leur champ `license` est absent du lock, pas
leur licence amont. Leurs versions exactes sont installées par `npm ci` selon
les SRI des lockfiles. Ils sont des outils de build/test uniquement et ne sont
pas redistribués dans les ZIP du Site Template ou du thème.

| Package | Version | Licence vérifiée sur le paquet exact | Preuve source |
| --- | ---: | --- | --- |
| `fast-deep-equal` | 3.1.3 | MIT | [`LICENSE` du tarball verrouillé](https://registry.npmjs.org/fast-deep-equal/-/fast-deep-equal-3.1.3.tgz) |
| `json-schema-traverse` | 1.0.0 | MIT | [`LICENSE` du tarball verrouillé](https://registry.npmjs.org/json-schema-traverse/-/json-schema-traverse-1.0.0.tgz) |
| `rechoir` | 0.6.2 (deux lockfiles) | MIT | [`LICENSE` et métadonnée npm](https://registry.npmjs.org/rechoir/-/rechoir-0.6.2.tgz) |
| `require-from-string` | 2.0.2 | MIT | [`license` du tarball verrouillé](https://registry.npmjs.org/require-from-string/-/require-from-string-2.0.2.tgz) |
| `dev-ip` | 1.0.1 | MIT | [`LICENSE-MIT` du tarball verrouillé](https://registry.npmjs.org/dev-ip/-/dev-ip-1.0.1.tgz) |
| `easy-extender` | 2.3.4 | Apache-2.0 | [`LICENSE` du tarball verrouillé](https://registry.npmjs.org/easy-extender/-/easy-extender-2.3.4.tgz) |
| `eazy-logger` | 4.1.0 | Apache-2.0 | [`LICENSE` du tarball verrouillé](https://registry.npmjs.org/eazy-logger/-/eazy-logger-4.1.0.tgz) |
| `limiter` | 1.1.5 | MIT | [`LICENSE.txt` et métadonnée npm](https://registry.npmjs.org/limiter/-/limiter-1.1.5.tgz) |
| `resp-modifier` | 6.0.2 | MIT | [`LICENSE-MIT` et `package.json` du tag amont](https://github.com/shakyshane/resp-modifier/tree/1bb27f7a8ab131b8dc80a541ff51164bf5f53a74) |

Les dépendances Adobe, Maven, npm et les outils de test déclarés dans les
manifestes et lockfiles du projet sont des outils de développement. Leurs
répertoires installés ne sont pas copiés dans le Site Template ou le thème.
Les ZIP ne contiennent que le contenu AEM validé, le thème compilé et ses
sources autorisées. Les licences de ces outils ne sont donc pas présentées
comme des composants redistribués.
