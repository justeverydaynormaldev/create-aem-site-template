# Provenance des fixtures HTML

Fixtures originales dérivées de la composition source Starter EN/FR (`site/src/main/content/jcr_root/content/reference-site/{en/home,fr/accueil}/.content.xml`), du catalogue et des scénarios `teaser.hero`, `teaser.context-variations`, `container.grid`, `navigation.language-root`, `language-navigation.multilingual`. Version de contrat Core Components 2.33.0, hooks et intentions vérifiables dans les six manifestes, preuves upstream versionnées dans le catalogue; markup représentatif, pas une capture de rendu AEM. Asset hero original existant servi directement; texte et destinations de lien localisés, CTA dirigé vers une ancre de fixture pour éviter des URLs AEM non disponibles. Les wrappers de décoration sont représentatifs; le header/footer est une composition minimale des hooks natifs, pas un rendu XF réel. Aucun script Core simulé, pas de collecte ni d'appel externe. Le serveur change uniquement la classe du body pour tester le contexte; aucune variation du composant. Empreintes Git des fixtures versionnées; #6 vérifiera le rendu réel.

## Skin pilote Core Download v2

Les fixtures EN/FR ajoutées pour le pilote Batch B utilisent uniquement les hooks documentés du Core Download v2 : `.cmp-download`, `.cmp-download__title`, `.cmp-download__title-link`, `.cmp-download__description`, `.cmp-download__properties`, `.cmp-download__property` et ses variantes `--filename/--size/--format`, `.cmp-download__property-label`, `.cmp-download__property-content`, `.cmp-download__action` et `.cmp-download__action-text`.

`download-complete` présente toutes les métadonnées; `download-partial` ne présente que le nom de fichier avec un titre et un nom longs; `download-minimal` omet les métadonnées et l’action. Ces variantes vérifient les conditions du HTL inspecté sans créer de conteneurs factices ni de JavaScript custom.

Les liens utilisent `/assets/download-en.pdf` ou `/assets/download-fr.pdf`, c'est-à-dire des PDF locaux existants sous `download.local-pdf`. Ils sont explicitement une destination de simulation hors ligne. Ils ne prouvent ni `coredownload`, ni URL HTTP, ni Content-Disposition, ni ACL, ni headers conditionnels, ni authoring AEM. Leur présence ne certifie pas un rendu ni un comportement runtime.

## Correspondance Core Download v2.33.0

Source upstream vérifiée : `download.html` du tag `core.wcm.components.reactor-2.33.0`, référencé dans le catalogue par le `blobSha` `e5019363d1dbb74d65b9c36ab339a89c7cafd42c`.

| Élément HTL / condition upstream | Fixture locale |
|---|---|
| Racine `cmp-download`, optionnellement `cq-dd-file` hors mode disabled | `.cmp-download`; aucune prétention sur `cq-dd-file`, conditionnel au mode runtime |
| `hasContent = download.filename` ; placeholder si fichier absent | Fixtures avec fichier de simulation local; `download-minimal` représente uniquement l’absence des métadonnées/action, pas un modèle AEM sans filename |
| Titre conditionnel, élément de titre natif (`h3` par défaut) | `<h3 class="cmp-download__title">` avec lien interne local uniquement quand l’URL simulée existe |
| `.cmp-download__title-link` avec `href="${download.url}"` | Même hook, `href` local explicite pour les essais |
| Description conditionnelle | `<div class="cmp-download__description">` uniquement dans la variante complète |
| `<dl>` conditionnel selon filename, size ou format | `<dl>` uniquement quand au moins une propriété est affichée |
| `cmp-download__property` filename/size/format | Variantes filename seul ou les trois propriétés |
| `<dt>/<dd>` avec labels i18n | `<dt>/<dd>` avec libellés EN/FR locaux |
| Action conditionnelle sur `download.url && download.actionText` | `<a class="cmp-download__action">` uniquement dans les variantes avec URL/action simulées |
| Attribut HTML natif `download` sur le lien | Non reconstitué : le HTL upstream n’ajoute pas cet attribut |
| URL `download.url` / servlet `coredownload` | Non reconstitué : seuls `/assets/download-{locale}.pdf` locaux sont servis |

Le GET des PDF locaux est limité à une vérification HTTP/MIME et à la signature `%PDF-`. Il ne valide ni `Content-Disposition`, ni headers conditionnels, ni ACL, ni Dispatcher, ni comportement du DownloadServlet.

## Skin pilote Core Separator v1

Source normative vérifiée : `separator.html` du tag `core.wcm.components.reactor-2.33.0`, blob `1350b802ea3fccb337cb43b97efd235890953e22`, référencé dans le catalogue. Le HTL conserve le `<hr class="cmp-separator__horizontal-rule">`; `role="none"` et `aria-hidden="true"` sont ajoutés uniquement lorsque le modèle natif `separator.decorative` est vrai. La policy `separator.default` fixe `isDecorative=false`; une instance peut être décorative.

Les fixtures originales EN/FR couvrent `separator.default`, `separator.subtle` (`separator--subtle`) et `separator.strong` (`separator--strong`). Une deuxième instance subtile porte les attributs natifs décoratifs afin de vérifier que la classe visuelle ne détermine pas la sémantique. Les styles réutilisent les tokens `--border`, `--muted`, `--ink` et `--space-3`, sans JavaScript Core simulé.

Ces fixtures vérifient le contrat source et le CSS compilé dans le Lab; elles ne démontrent ni le HTML HTL rendu, ni l'authoring, ni l'accessibilité runtime AEM. La validation runtime reste différée à l'issue #6.

## Audit baseline/head du pilote

Comparaison auditable sur le SHA baseline `01a54a18efb387832b12c7a807c4a29be4758ff0` et le head pilote `8c72f61834e69348fe93f0795fd8bf4cff27684a` :

| Package / chemin | Version | Advisory | Résultat |
|---|---:|---|---|
| `@adobe/aem-site-template-builder` | `2.3.2` | — | Package parent de la dépendance résiduelle |
| `shelljs` | `0.8.5` | — | Dépendance du builder |
| `glob` | `7.2.3` | `GHSA-c6wh-w8c3-cv3g` | `fixAvailable=false` |

Baseline et head rapportent chacune exactement 3 vulnérabilités moderate : `@adobe/aem-site-template-builder`, `shelljs`, `glob`. Aucun manifeste ou lockfile n'a été modifié par le pilote. Cette comparaison ne transforme pas l'audit en preuve runtime Adobe.

## Batch B.1 — Breadcrumb v3 et Table of Contents v1

Base de travail : `408e5abbc2efb9214b705d4840d5e39fff8208c0` (main, après Batch B Separator). Le changement s'applique au Theme et aux fixtures/tests/docs du Reference Project uniquement. Le générateur npm n'est pas modifié; aucun projet nouvellement généré ni runtime AEM n'est testé ou revendiqué.

Sources Adobe consultées au tag Core Components `core.wcm.components.reactor-2.33.0`, sans modifier les contrats existants :

| Source | Blob SHA | Détail retenu pour les fixtures |
|---|---|---|
| [Breadcrumb v3 HTL](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/breadcrumb/v3/breadcrumb/breadcrumb.html) | `8cc7e900d4c84caf3da6b5f5a3985b863bcd6370` | `<nav class="cmp-breadcrumb" role="navigation">`, `<ol>` et microdata `BreadcrumbList`/`ListItem`, `aria-current="page"` pour l'élément actif; l'ancre est déballée si l'élément est actif **ou** si son lien natif est invalide. |
| [TableOfContents v1 HTL](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/tableofcontents/v1/tableofcontents/tableofcontents.html) | `2814ef6afe01f4679d32d240ad72272067500219` | En sortie initiale, placeholder `.cmp-toc__placeholder` avec id/configuration native; le HTL ne produit pas la liste de navigation. |
| [TableOfContentsFilter](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/bundles/core/src/main/java/com/adobe/cq/wcm/core/components/internal/servlets/TableOfContentsFilter.java) | `7a8b4a254d84ae78326fe270cb1a6ce82a942b5d` | Si le filtre natif activé intercepte la page, il remplace le placeholder par `.cmp-toc__content`, conserve seulement l'id de composant, et produit des `ul` ou `ol` imbriqués puis des `li > a` sans classes sur ces éléments. Il choisit le même tag de liste à chaque niveau; il peut générer un id d'ancre de titre absent. |
| [TableOfContents modèle/API](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/bundles/core/src/main/java/com/adobe/cq/wcm/core/components/models/TableOfContents.java) | `d783b45c1d755f2956e4fccde2f3a16f89c60de2` | La classe de sortie est `cmp-toc__content`; `PN_INCLUDE_CLASSES` est une propriété native de policy qui sélectionne les titres; `bulleted` donne `ul` et `numbered` donne `ol`. |

Les fixtures EN/FR ajoutent un fil d'Ariane à cinq niveaux : ancres natives locales, parent non cliquable à lien invalide, puis page courante non cliquable. Les positions et attributs de microdata suivent le HTL; seul l'élément actif porte `aria-current="page"`. La hiérarchie longue sert au contrôle de wrapping, pas à l'affirmation d'une arborescence AEM.

Deux extraits HTML statiques présentent la structure post-filtre, l'un en listes imbriquées `ul`, l'autre en `ol`, avec ancres vers les mêmes titres H2/H3. Pour isoler cette scène, les exemples supposent une **hypothèse de policy native alternative** avec `includeClasses=toc-b1-sample` (propriété de policy `PN_INCLUDE_CLASSES` exposée par le modèle, sérialisée dans le placeholder); cette restriction ne fait pas partie de `table-of-contents.default`, qui ne configure pas `includeClasses`. Les fixtures ne décrivent donc pas le comportement par défaut du projet et aucune policy n'est modifiée. Le placeholder conserve les attributs natifs `data-cmp-toc-*` mais ne contient ni liste ni lien. Les sorties figées illustrent le contrat source : elles ne sont pas calculées par un JS, ne prétendent pas activer le filtre, et ne constituent ni un rendu AEM ni un test du comportement réel d'ID du filtre. Les listes et ancres de ces extraits ont volontairement aucun attribut `class`, conforme au code Adobe inspecté.

Le skin étend uniquement `_navigation.scss`; il réutilise les tokens de focus/couleur/espacement existants, ne crée aucune catégorie clientlib, dépendance, Style ID ni policy. Les tests navigateur suivent les liens locaux, font parcourir Tab et Shift+Tab, vérifient les listes/ancres/focus et l'absence de débordement (320/360/1200px) ainsi qu'axe sur EN/FR, light/dark et contextes. Ils vérifient les fixtures et le CSS compilé, non le filtre Servlet, les policies effectives, l'authoring, le Data Layer/ACDL ni l'accès AEM. L'activation F01 demeure différée et désactivée par défaut; aucun nœud TOC, configuration OSGi, clientlib ou code JCR n'est provisionné.

Le SHA final du head ne peut pas être documenté avant création d'un commit; il n'est pas présumé par cette preuve. La preuve d'exécution (commandes, versions observées et résultats) est consignée dans [le guide du projet](../../docs/native-vertical-slice.md) après exécution des gates applicables. Aucune preuve runtime n'est revendiquée.
