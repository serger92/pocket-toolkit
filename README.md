# Pocket Toolkit

Plus de 200 outils qui fonctionnent entièrement dans le navigateur : images, PDF, reconnaissance de texte, données, code, texte, design, calculs, sécurité, notes. Les fichiers traités ne quittent pas l'appareil.

**Ouvrir l'application : <https://serger92.github.io/pocket-toolkit/>**

- 214 outils, 13 catégories, 12 langues de menus (l'intérieur des outils est traduit en français seulement), 13 thèmes
- Fonctionne hors ligne et s'installe comme une application
- JavaScript simple : aucune compilation, aucune dépendance à installer

## Lancer en local

```bash
python3 -m http.server 8791 --bind 127.0.0.1
```

Puis ouvrir <http://127.0.0.1:8791>. Pour l'installer : **Réglages › Hors ligne** (Chrome, Edge), ou **Fichier › Ajouter au Dock** (Safari).

## Organisation

| Chemin | Contenu |
| --- | --- |
| `index.html`, `app.css` | Page et styles |
| `js/core.js`, `js/app.js` | Fonctions communes, navigation, réglages |
| `js/tools-*.js` | Les outils, déclarés avec `Kit.add({ … })` |
| `js/i18n*`, `js/ui-tr.js` | Traductions |
| `js/csp.js` | Politique de sécurité du contenu (copie locale) |
| `js/offline.js`, `sw.js`, `manifest.webmanifest` | Hors ligne et installation |
| `lib/` | Bibliothèques tierces, copies non modifiées |
| `ocr/` | Modèles de reconnaissance de texte |

## Publier une modification

Augmenter le numéro `?v=` partout dans `index.html`. Les navigateurs qui ont l'application en mémoire prennent alors la nouvelle version.

## Sécurité

- Seuls les fichiers de l'application peuvent s'exécuter ou être contactés.
- Chiffrement : AES-256-GCM, clé PBKDF2-SHA-256 à 600 000 itérations.
- Notes, tâches et factures sont gardées **en clair** dans le navigateur. L'export de sauvegarde peut être chiffré.

## Licences

Les bibliothèques tierces gardent leur licence : voir [`lib/LICENSES.txt`](lib/LICENSES.txt).
