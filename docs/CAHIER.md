# PROJET — STUDYTRACK

## Cahier de conception et documentation générale

**Version :** 1.0  
**Statut :** Conception  
**Type :** Application web personnelle  
**Public cible :** Élève de Terminale générale  
**Année scolaire :** 2026–2027

---

# 01. VISION DU PROJET

## 1.1 Présentation

StudyTrack est une application web personnelle destinée à centraliser la gestion du travail scolaire, le suivi des résultats et la progression pédagogique d'un élève.

L'application doit permettre de suivre l'ensemble de sa scolarité depuis une interface unique.

Elle ne doit pas être un simple carnet de notes, mais un véritable outil d'analyse et d'accompagnement scolaire.

## 1.2 Problématique

Les informations scolaires sont généralement dispersées entre :
- Les plateformes scolaires.
- Les cahiers et classeurs.
- Les documents de cours.
- Les applications de révision.
- Les notes personnelles.

Cette dispersion rend difficile le suivi global de ses résultats et de ses connaissances.

StudyTrack doit résoudre ce problème en regroupant toutes ces informations.

## 1.3 Objectifs principaux

1. Centraliser toutes les matières.
2. Enregistrer et analyser les évaluations.
3. Calculer automatiquement les moyennes.
4. Suivre les chapitres et notions étudiés.
5. Mesurer la maîtrise des connaissances.
6. Identifier les matières nécessitant davantage de travail.
7. Visualiser l'évolution des résultats.
8. Définir des objectifs scolaires.
9. Préparer efficacement les examens.
10. Conserver un historique scolaire exploitable.

## 1.4 Principes fondamentaux

- Simplicité d'utilisation.
- Fiabilité des calculs.
- Rapidité d'accès aux informations.
- Interface moderne et cohérente.
- Données privées.
- Possibilité de personnaliser les matières.
- Aucune fonctionnalité inutilement complexe.

---

# 02. CAHIER DES CHARGES

## 2.1 Périmètre fonctionnel

L'application comportera les modules suivants :

| Module | Responsabilité |
|---|---|
| Dashboard | Vue générale de la scolarité |
| Matières | Gestion individuelle des matières |
| Évaluations | Gestion des notes et coefficients |
| Chapitres | Suivi des contenus étudiés |
| Notions | Suivi de la maîtrise des connaissances |
| Statistiques | Analyse des résultats |
| Objectifs | Définition des objectifs scolaires |
| Révisions | Organisation des révisions |
| Paramètres | Configuration de l'application |
| Sauvegardes | Exportation et restauration |

## 2.2 Gestion des matières

Chaque matière doit posséder :
- Un nom.
- Une catégorie.
- Une couleur d'identification.
- Une moyenne calculée.
- Un objectif de moyenne.
- Une liste d'évaluations.
- Une liste de chapitres.
- Une progression pédagogique.
- Des statistiques individuelles.

Les matières doivent pouvoir être ajoutées, modifiées, archivées et supprimées.

Les catégories doivent être personnalisables :
- Spécialités.
- Tronc commun.
- Options.
- Autres.

## 2.3 Gestion des évaluations

Chaque évaluation doit contenir :

| Champ | Description |
|---|---|
| Nom | Nom de l'évaluation |
| Note obtenue | Résultat obtenu |
| Note maximale | Barème de l'évaluation |
| Coefficient | Importance de l'évaluation |
| Date | Date de l'évaluation |
| Type | DS, DM, oral, interrogation, projet |
| Chapitre | Chapitre concerné |
| Commentaire | Remarque personnelle |

L'application doit accepter les notes sur différents barèmes : /10, /20, /40, etc.

Les notes doivent être normalisées sur 20 pour les calculs.

Une évaluation peut être modifiée ou supprimée.

Une évaluation sans note ne doit pas être intégrée dans les moyennes.

## 2.4 Gestion des chapitres

Chaque chapitre doit contenir :
- Un titre.
- Une matière associée.
- Une description facultative.
- Une date de début.
- Une date de fin facultative.
- Un statut d'avancement.
- Une liste de notions.
- Des remarques personnelles.
- Des ressources facultatives.

Statuts disponibles :

1. Non commencé.
2. En cours.
3. Terminé.
4. À revoir.
5. Maîtrisé.

Le statut « Maîtrisé » représente un niveau de connaissance supérieur à la simple fin du chapitre.

## 2.5 Gestion des notions

Les notions représentent les éléments précis à connaître dans un chapitre.

Chaque notion possède :
- Un titre.
- Une description.
- Un statut de maîtrise.
- Une date de dernière révision.
- Un commentaire personnel.

Niveaux de maîtrise :

- Non étudiée.
- Découverte.
- En cours d'apprentissage.
- Acquise.
- Maîtrisée.

Une notion peut être revue indépendamment de son chapitre.

## 2.6 Gestion des objectifs

L'utilisateur doit pouvoir définir :
- Une moyenne générale cible.
- Une moyenne cible par matière.
- Des objectifs de maîtrise par chapitre.
- Des objectifs de progression.

L'application doit comparer les résultats réels aux objectifs.

Elle doit également pouvoir calculer la note nécessaire lors d'une prochaine évaluation pour atteindre une moyenne cible, lorsque ce calcul est mathématiquement possible.

## 2.7 Dashboard

Le Dashboard doit afficher :

**Indicateurs généraux**
- Moyenne générale.
- Nombre de matières.
- Nombre d'évaluations.
- Nombre de chapitres terminés.
- Nombre de notions maîtrisées.
- Progression générale.

**Analyses**
- Classement des matières par moyenne.
- Évolution de la moyenne générale.
- Évolution par matière.
- Matières les plus performantes.
- Matières prioritaires.
- Comparaison entre moyennes et objectifs.

**Informations récentes**
- Dernières évaluations.
- Derniers chapitres modifiés.
- Chapitres à revoir.
- Prochains objectifs.

Le dashboard doit être personnalisable et ne doit pas afficher de données fictives lorsque la base est vide.

---

# 03. SPÉCIFICATIONS FONCTIONNELLES

## 3.1 Navigation générale

La navigation principale doit être organisée autour d'une barre latérale.

Éléments :
- Dashboard.
- Toutes les matières.
- Révisions.
- Statistiques.
- Objectifs.
- Paramètres.

Les matières peuvent également être accessibles directement depuis la barre latérale.

## 3.2 Page d'une matière

Chaque matière dispose de sa propre page.

Organisation recommandée :

**En-tête**
- Nom de la matière.
- Catégorie.
- Moyenne actuelle.
- Objectif.
- Indicateur de progression.

**Onglet Notes**
- Liste des évaluations.
- Ajout d'une évaluation.
- Modification et suppression.
- Moyenne de la matière.
- Historique des notes.

**Onglet Chapitres**
- Liste des chapitres.
- Ajout de chapitres.
- Modification des statuts.
- Progression des chapitres.

**Onglet Notions**
- Liste des notions.
- Niveau de maîtrise.
- Dernière révision.
- Identification des lacunes.

**Onglet Statistiques**
- Évolution des notes.
- Répartition des résultats.
- Comparaison avec l'objectif.

## 3.3 Recherche et filtrage

Les évaluations doivent pouvoir être filtrées par :
- Date.
- Type.
- Chapitre.
- Note.
- Coefficient.

Les chapitres doivent pouvoir être filtrés par statut.

Une recherche générale doit permettre de retrouver rapidement une matière, un chapitre ou une notion.

## 3.4 Révisions

Le module Révisions doit permettre de :
- Retrouver les chapitres à revoir.
- Identifier les notions non maîtrisées.
- Créer des séances de révision.
- Associer une séance à une matière et à un chapitre.
- Enregistrer la date de révision.
- Évaluer sa maîtrise après une séance.
- Consulter l'historique des révisions.

Une priorisation peut être calculée à partir de la maîtrise, de la dernière révision et des difficultés observées.

## 3.5 Historique

L'application doit conserver les anciennes évaluations et permettre de consulter les résultats sur différentes périodes.

Les moyennes doivent pouvoir être comparées entre périodes.

---

# 04. UX/UI DESIGN

## 4.1 Direction artistique

L'interface doit adopter un style Dark moderne, sobre et professionnel.

**Interdiction d'utiliser le violet comme couleur principale ou secondaire.**

Palette de départ :

| Élément | Couleur |
|---|---|
| Background principal | #0B0F14 |
| Background secondaire | #111820 |
| Cartes | #171F29 |
| Surfaces interactives | #202B37 |
| Bordures | #293544 |
| Texte principal | #F1F5F9 |
| Texte secondaire | #94A3B8 |
| Accent principal | #38BDF8 |
| Succès | #34D399 |
| Attention | #FBBF24 |
| Erreur | #F87171 |

Ces couleurs constituent une base à valider pendant la conception graphique.

## 4.2 Principes d'interface

- Interface aérée.
- Hiérarchie visuelle claire.
- Cartes statistiques.
- Graphiques lisibles.
- Navigation persistante.
- Boutons d'action facilement identifiables.
- Tableaux adaptés aux évaluations.
- Formulaires simples.
- Animations discrètes.
- Retours visuels après les actions.

## 4.3 Responsive design

L'application doit être utilisable sur :
- Ordinateur.
- Tablette.
- Smartphone.

La priorité de conception reste l'ordinateur.

## 4.4 Accessibilité

- Contrastes suffisants.
- Textes lisibles.
- Navigation au clavier.
- Libellés explicites.
- Ne pas communiquer une information uniquement par une couleur.

---

# 05. ARCHITECTURE TECHNIQUE

## 5.1 Technologies proposées

| Technologie | Utilisation |
|---|---|
| React | Interface utilisateur |
| TypeScript | Typage et fiabilité |
| Vite | Environnement de développement |
| Tailwind CSS | Styles |
| Recharts | Graphiques |
| React Router | Navigation |
| IndexedDB | Stockage local |
| Zod | Validation des données |
| Vitest | Tests unitaires |
| Playwright | Tests fonctionnels |

Les versions devront être vérifiées et stabilisées au démarrage du développement.

## 5.2 Architecture générale

Architecture modulaire :

- Présentation : pages et composants.
- Logique métier : calculs et règles.
- Données : stockage et récupération.
- Validation : contrôle des données.
- Utilitaires : fonctions communes.

Les calculs de moyenne ne doivent pas être dispersés dans les composants graphiques.

Ils doivent être centralisés dans des services indépendants.

## 5.3 Organisation du projet

Structure indicative :

src/
- app/
  - routes/
  - providers/
- components/
  - layout/
  - ui/
  - charts/
  - forms/
- features/
  - dashboard/
  - subjects/
  - grades/
  - chapters/
  - notions/
  - revisions/
  - objectives/
  - statistics/
  - settings/
- services/
  - calculations/
  - storage/
  - backup/
- hooks/
- types/
- utils/
- styles/
- tests/

Cette structure devra évoluer avec les besoins réels.

## 5.4 Architecture de stockage

Pour la première version :

Application locale sans serveur obligatoire.

IndexedDB servira à conserver les données structurées.

Avantages :
- Fonctionnement sans connexion Internet.
- Données persistantes.
- Gestion de plusieurs objets liés.
- Possibilité de sauvegarder les informations.

Une architecture de stockage abstraite devra permettre de remplacer ou compléter IndexedDB ultérieurement.

---

# 06. MODÈLE DE DONNÉES

## 6.1 Entités principales

**Subject**
- id
- name
- category
- color
- targetAverage
- isArchived
- createdAt
- updatedAt

**Evaluation**
- id
- subjectId
- title
- score
- maxScore
- coefficient
- type
- date
- chapterId
- comment
- createdAt
- updatedAt

**Chapter**
- id
- subjectId
- title
- description
- status
- startDate
- endDate
- createdAt
- updatedAt

**Notion**
- id
- chapterId
- title
- description
- masteryLevel
- lastReviewedAt
- comment

**RevisionSession**
- id
- subjectId
- chapterId
- date
- duration
- comment
- masteryBefore
- masteryAfter

**Objective**
- id
- type
- subjectId
- targetValue
- deadline
- status

**Settings**
- theme
- schoolYear
- dashboardPreferences
- calculationPreferences

## 6.2 Relations

- Une matière possède plusieurs évaluations.
- Une matière possède plusieurs chapitres.
- Un chapitre appartient à une matière.
- Un chapitre possède plusieurs notions.
- Une évaluation peut être associée à un chapitre.
- Une séance de révision peut concerner un chapitre.
- Un objectif peut concerner une matière ou l'ensemble de la scolarité.

Les identifiants doivent être uniques.

Les relations doivent être validées avant l'enregistrement.

## 6.3 Intégrité des données

Règles :
- Une note ne peut pas être négative.
- Le barème doit être supérieur à zéro.
- Le coefficient doit être strictement positif.
- Une évaluation doit appartenir à une matière existante.
- Un chapitre doit appartenir à une matière existante.
- Une notion doit appartenir à un chapitre existant.
- Les dates doivent être valides.

La suppression d'une matière doit proposer une confirmation et expliquer les conséquences sur ses évaluations et chapitres.

---

# 07. CALCULS ET INDICATEURS

## 7.1 Normalisation des notes

Toutes les notes sont ramenées sur 20 :

Note normalisée = (Note obtenue / Note maximale) × 20

Exemple :

15/30 = 10/20.

## 7.2 Moyenne d'une matière

Moyenne pondérée :

Moyenne = Σ(note × coefficient) / Σ(coefficients)

Seules les évaluations possédant une note valide sont prises en compte.

Les coefficients doivent être strictement positifs.

## 7.3 Moyenne générale

La méthode de calcul doit être configurable.

Deux modes sont prévus :

**Mode 1 : moyenne des matières**

Chaque matière possède le même poids.

**Mode 2 : moyenne pondérée des matières**

Chaque matière possède un coefficient global défini dans les paramètres.

Le système doit également distinguer la moyenne scolaire personnelle d'une estimation de moyenne au bac.

Les coefficients officiels du baccalauréat ne doivent jamais être confondus avec les coefficients des évaluations de l'enseignant.

## 7.4 Classement

Le classement doit être calculé à partir des moyennes des matières.

Il doit permettre :
- Un classement décroissant.
- L'affichage des égalités.
- L'exclusion des matières sans note.
- Le filtrage par catégorie.

## 7.5 Progression pédagogique

La progression des chapitres doit être calculée à partir de leur statut.

Les notions doivent également posséder un indicateur de maîtrise.

Il faut distinguer :
- Chapitres étudiés.
- Chapitres terminés.
- Chapitres maîtrisés.
- Notions acquises.
- Notions à revoir.

La progression pédagogique ne doit pas être assimilée automatiquement à une preuve de maîtrise réelle.

## 7.6 Objectifs de notes

L'application doit pouvoir répondre à des questions comme :

- Quelle note dois-je obtenir pour atteindre 15 de moyenne ?
- Quelle sera ma moyenne si j'obtiens 16 au prochain DS ?
- Quelle matière est la plus éloignée de mon objectif ?

Les résultats doivent tenir compte des coefficients et des notes déjà enregistrées.

Les cas impossibles ou insuffisamment renseignés doivent être clairement signalés.

---

# 08. SÉCURITÉ ET SAUVEGARDE

## 8.1 Confidentialité

L'application est personnelle.

La première version ne nécessite :
- Ni inscription.
- Ni compte utilisateur.
- Ni serveur distant.
- Ni partage public.

Les données doivent rester dans le navigateur de l'utilisateur.

## 8.2 Sauvegarde

Fonctionnalités obligatoires :
- Exportation complète des données.
- Importation d'une sauvegarde.
- Vérification du format importé.
- Prévention des imports invalides.
- Confirmation avant remplacement des données existantes.

Format recommandé : JSON versionné.

## 8.3 Protection contre les pertes

L'application doit :
- Enregistrer automatiquement les modifications.
- Signaler les erreurs de stockage.
- Éviter les écrasements involontaires.
- Prévoir une sauvegarde manuelle régulière.

Il faudra préciser que les données du navigateur peuvent être perdues lors d'une suppression des données du site ou d'un changement d'appareil.

---

# 09. TESTS ET VALIDATION

## 9.1 Tests de calcul

Cas obligatoires :
- Note sur 20.
- Note sur 10.
- Note sur 40.
- Plusieurs coefficients.
- Évaluation sans note.
- Matière sans évaluation.
- Coefficient invalide.
- Objectif impossible à atteindre.

## 9.2 Tests fonctionnels

- Ajouter une matière.
- Modifier une matière.
- Supprimer une matière.
- Ajouter une évaluation.
- Modifier une note.
- Supprimer une évaluation.
- Ajouter un chapitre.
- Modifier sa progression.
- Ajouter une notion.
- Créer un objectif.
- Exporter les données.
- Restaurer une sauvegarde.

## 9.3 Critères de validation

La première version sera considérée comme fonctionnellement complète lorsque :

1. Toutes les matières sont administrables.
2. Les évaluations sont correctement enregistrées.
3. Les moyennes sont exactes.
4. Les classements sont fiables.
5. Les chapitres et notions sont suivis.
6. Les statistiques sont cohérentes.
7. Les objectifs fonctionnent.
8. Les données persistent après fermeture du navigateur.
9. Les sauvegardes peuvent être restaurées.
10. L'interface est utilisable sur ordinateur et mobile.

---

# 10. ROADMAP PRÉVISIONNELLE

## Phase 0 — Documentation
- Vision du projet.
- Cahier des charges.
- Spécifications.
- Architecture.
- Modèle de données.
- Identité visuelle.
- Règles de calcul.

## Phase 1 — Fondations
- Initialisation du projet.
- Configuration des technologies.
- Architecture des dossiers.
- Navigation.
- Design system.
- Stockage local.

## Phase 2 — Gestion scolaire
- Gestion des matières.
- Gestion des évaluations.
- Calcul des moyennes.
- Gestion des chapitres.
- Gestion des notions.

## Phase 3 — Dashboard
- Moyenne générale.
- Classement.
- Statistiques.
- Graphiques.
- Historique.
- Objectifs.

## Phase 4 — Révisions
- Gestion des séances.
- Priorisation.
- Suivi de maîtrise.
- Historique des révisions.
- Identification des lacunes.

## Phase 5 — Fiabilité
- Sauvegarde.
- Restauration.
- Tests.
- Gestion des erreurs.
- Optimisations.

## Phase 6 — Finalisation
- Vérification complète.
- Responsive design.
- Accessibilité.
- Documentation technique.
- Préparation de la mise en ligne.

---

# CONCLUSION

StudyTrack doit devenir un espace de gestion scolaire personnel complet.

Sa valeur principale ne réside pas uniquement dans le calcul des moyennes, mais dans sa capacité à relier les résultats scolaires, les connaissances acquises, les lacunes et les objectifs.

Le projet doit être développé de manière modulaire, avec une séparation claire entre l'interface, les règles métier et le stockage.

**Principe directeur : chaque donnée enregistrée doit pouvoir être utilisée pour mieux comprendre la progression scolaire et prendre de meilleures décisions de travail.**