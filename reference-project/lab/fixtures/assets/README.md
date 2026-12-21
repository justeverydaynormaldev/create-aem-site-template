# Offline Lab — assets de développement

Ces trois binaires sont des copies byte-for-byte des ressources originales déjà
utilisées par les fixtures EN/FR du Lab. Le serveur les lit exclusivement depuis
ce dossier : le Lab reste complet quand Essential retire les images et documents
Starter du payload AEM.

| Fixture locale | Source du Reference Project | SHA-256 |
| --- | --- | --- |
| `hero.jpg` | `site/src/main/content/jcr_root/content/dam/reference-site/images/shared/hero.jpg/_jcr_content/renditions/original` | `baa4c107fcb4cfd6ccc34a4fe5338a12622f6cb075dd4103d6eaa1ddba007e53` |
| `download-en.pdf` | `site/src/main/content/jcr_root/content/dam/reference-site/documents/en/sample.pdf/_jcr_content/renditions/original` | `06d48c3438e5ef5c4225eabcedc33faf189b616d7b41ff9138d3413c1606aa83` |
| `download-fr.pdf` | `site/src/main/content/jcr_root/content/dam/reference-site/documents/fr/sample.pdf/_jcr_content/renditions/original` | `9181b213959c70fdeeef9239568d9d1e16336334fdb5a2d1c33b2acb4ca2e686` |

Contrôler les copies avec :

```bash
sha256sum lab/fixtures/assets/hero.jpg \
  lab/fixtures/assets/download-en.pdf \
  lab/fixtures/assets/download-fr.pdf
```

Ces ressources servent uniquement les fixtures locales du Lab. Elles ne sont pas
des sources ajoutées au Theme, ne sont pas incluses dans les archives Adobe et ne
prouvent aucun rendu ni comportement runtime AEM.
