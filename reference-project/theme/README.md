# Reference Site Theme

Première tranche de skin neutre du contrat Core 2.33.0, sans backend ni réimplémentation des comportements Core. Node 22 et npm 10.9.4, npm ci, npm run typecheck, npm run build. Le build produit les entrées CSS et JS attendues par Adobe; ressources éventuelles dans dist/resources. Le JS est un point d'entrée sans comportement custom.

Les tokens primitifs sont dans src/tokens/_primitives.scss. Les rôles et Light/Dark dans _semantic.scss; les contextes de page et section dans _context.scss. Le markup et les classes de décoration Core sont les hooks de style. Ne pas modifier les Style IDs JCR pour changer le skin. Les sources du thème se buildent sans le projet parent. Live Development D3 et couverture intégrale restent dans Batch B; aucune preuve de runtime AEM.
