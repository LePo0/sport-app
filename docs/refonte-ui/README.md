# Refonte UI — kit pour Claude Code

1. Copie ce dossier dans le repo sous `docs/refonte-ui/` (il ne contient pas de code exécuté par l'app).
2. Lance Claude Code à la racine du repo avec :

   > Lis `docs/refonte-ui/PLAN_REFONTE.md` et les captures dans `docs/refonte-ui/maquettes/png/`, puis exécute la phase 0 et attends ma validation.

3. Avance phase par phase (le plan demande un arrêt après l'inventaire).

## Contenu

- `PLAN_REFONTE.md` : le plan complet (règles de design, contraintes, étapes, critères de vérification).
- `design/tokens.ts` : couleurs, typographie, espacements, rayons et glows à reporter dans `src/theme/`.
- `maquettes/png/` : captures 2x de chaque écran (01 = design system, 10 = tab bar).
- `maquettes/html/` : les mêmes écrans en HTML autonome, à ouvrir dans un navigateur (polices via Google Fonts) ; les liens entre écrans fonctionnent.
- `maquettes/source/` : fichiers d'origine du canevas de design (référence uniquement).
