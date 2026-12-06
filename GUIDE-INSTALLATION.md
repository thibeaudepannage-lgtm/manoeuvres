# Manœuvres & émargement — Guide d'installation

Application de gestion des manœuvres mensuelles avec émargement par signature sur tablette.

## Comment ça marche

```
 TABLETTE (caserne, sans Internet)           ESPACE EN LIGNE (Firebase)           VOUS, CHEZ VOUS
 ─────────────────────────────────           ──────────────────────────         ──────────────────
 • créer les manœuvres                        copie de sécurité de toutes        • code d'accès
 • émargement des agents (signature)   ───►   les données, signatures           • statistiques
 • clôture, statistiques, PDF                 comprises                          • PDF annuel, Excel
 • données stockées SUR la tablette    (envoi automatique dès que la
                                        tablette capte Internet :
                                        partage de connexion)
```

- La **tablette est la référence** : tout fonctionne sans Internet. Les données restent sur la tablette.
- Dès que vous activez le **partage de connexion** de votre téléphone, la tablette envoie toute seule les
  nouveautés (le badge en haut à droite passe à « Synchronisé hh:mm »).
- **Chez vous**, vous ouvrez la même adresse, choisissez « Consultation à distance », tapez votre code et
  vous accédez aux statistiques, aux tableaux Excel et au PDF annuel (en lecture seule).

---

## Étape 1 — Créer l'espace en ligne (Google Firebase, gratuit), environ 10 min

L'offre gratuite de Firebase (« Spark ») **ne se met jamais en pause**, même si la tablette ne se
connecte qu'une fois par mois, et ne demande **aucune carte bancaire**.

1. Allez sur <https://console.firebase.google.com> avec un compte Google (Gmail) →
   **Créer un projet** → nom : `manoeuvres-epieds` → vous pouvez **désactiver Google Analytics** → Créer.
2. **Compte administrateur** : menu **Créer (Build) → Authentication → Commencer** :
   - onglet **Mode de connexion** : activez **Adresse e-mail/Mot de passe** → Enregistrer ;
   - onglet **Utilisateurs → Ajouter un utilisateur** : votre e-mail + **votre code d'accès**
     (c'est le mot de passe que vous taperez chez vous et sur la tablette) ;
   - onglet **Paramètres → Actions des utilisateurs** : **décochez « Activer la création (inscription) »**
     (personne d'autre ne pourra créer de compte).
3. **Base de données** : menu **Créer (Build) → Firestore Database → Créer une base de données** :
   - emplacement : **europe-west9 (Paris)** ;
   - mode : **production** → Créer ;
   - onglet **Règles** : remplacez tout par le contenu du fichier `firestore.rules`, **en mettant votre
     adresse e-mail** à la place de `VOTRE.ADRESSE@EXEMPLE.FR` → **Publier**.
4. **Identifiants du projet** : roue dentée ⚙ → **Paramètres du projet → Général** : notez
   - l'**ID du projet** (ex. `manoeuvres-epieds`) ;
   - la **Clé API Web** (commence par `AIza…`).
   *Si la clé n'apparaît pas* : en bas de cette page, cliquez sur l'icône **`</>`** (ajouter une appli
   Web), donnez un nom, validez : la configuration affichée contient `apiKey` et `projectId`.
5. Ouvrez le fichier `js/config.js` avec le Bloc-notes et remplissez les 3 valeurs :
   ```js
   firebaseApiKey:    'AIzaSy...',
   firebaseProjectId: 'manoeuvres-epieds',
   adminEmail:        'votre@adresse.fr'
   ```
   (La clé API Web n'est pas un secret : la protection vient de votre code et des règles de l'étape 3.)

> Capacité de l'offre gratuite : 1 Go de stockage. Une année complète (20 agents, 12 manœuvres,
> signatures comprises) représente environ 5 Mo.
## Étape 2 — Mettre l'application en ligne (Netlify, gratuit), environ 3 min

1. Allez sur <https://app.netlify.com/drop> (créez un compte gratuit si demandé).
2. **Glissez-déposez le dossier `manoeuvres`** entier dans la page.
3. Netlify donne une adresse du type `https://nom-au-hasard.netlify.app`. Dans **Site configuration →
   Change site name**, vous pouvez la renommer, par exemple `manoeuvres-epieds.netlify.app`.

> Pour mettre à jour l'application plus tard : modifiez les fichiers, augmentez `VERSION` dans `sw.js`
> (ex. `manoeuvres-v3`), puis redéposez le dossier dans **Deploys** du site Netlify.

### Variante : GitHub Pages (au lieu de Netlify)

1. Créez un compte sur <https://github.com>, puis **New repository** : nom `manoeuvres`,
   visibilité **Public** (obligatoire pour GitHub Pages gratuit) → **Create repository**.
2. Cliquez sur **uploading an existing file**, puis glissez **le contenu** du dossier `manoeuvres`
   (les fichiers `index.html`, `sw.js`… et les dossiers `css`, `js`, `icons`), **pas le dossier lui-même** :
   `index.html` doit être à la racine du dépôt. → **Commit changes**.
3. **Settings → Pages** : *Source* = **Deploy from a branch**, *Branch* = **main**, dossier **/ (root)**
   → **Save**. Après 1 à 2 minutes, l'adresse s'affiche : `https://votre-nom.github.io/manoeuvres/`.

Le dépôt est public : n'y mettez que le code de l'application. **Aucune donnée de la caserne n'y
figure** (agents, signatures et statistiques restent sur la tablette et dans Firebase, protégés par
votre code). La clé API Firebase dans `js/config.js` n'est pas un secret. Si vous ne voulez pas que votre
adresse e-mail soit visible, laissez `adminEmail: ''` et tapez-la à la connexion.

> Mise à jour : augmentez `VERSION` dans `sw.js`, puis **Add file → Upload files** avec les fichiers
> modifiés (ils remplacent les anciens) → **Commit changes**.

## Étape 3 — Installer sur la tablette Samsung (une seule fois, avec Internet)

1. Activez le partage de connexion de votre téléphone, connectez la tablette.
2. Ouvrez **Chrome** sur la tablette → tapez l'adresse Netlify.
3. Menu **⋮ → « Ajouter à l'écran d'accueil » / « Installer l'application »**.
   Utilisez ensuite **toujours l'icône « Manœuvres »** de l'écran d'accueil.
4. Choisissez **« Tablette de la caserne »**, puis remplissez le paramétrage initial :
   nom de la caserne, **logo** (photo ou image enregistrée sur la tablette), année de départ,
   **identifiant + mot de passe administrateur**, liste des agents (un par ligne : `NOM Prénom`).
5. **Paramètres & sauvegarde → Synchronisation en ligne** : saisissez le code d'accès (mot de passe Firebase)
   puis **Connecter**. Les données partent aussitôt.
6. **Vérifiez le mode hors ligne** : coupez le Wi-Fi / mode avion, fermez puis rouvrez l'application
   depuis l'icône. Elle doit s'ouvrir normalement.

## Étape 4 — Depuis chez vous

Ouvrez l'adresse Netlify sur votre ordinateur → **« Consultation à distance »** → votre code.
Les données sont rechargées à chaque ouverture (bouton **Actualiser** aussi disponible).

---

## Utilisation au quotidien

**Administrateur :** Créer la manœuvre → Lancer l'émargement → (agents signent) → se reconnecter →
**CLÔTURER LA MANŒUVRE** → Statistiques → Export annuel PDF.

**Agent :** Ouvrir la manœuvre → Toucher son nom → Signer avec le doigt → **Valider ma signature**.

- Vert = présent (signé) · Orange = en attente · Rouge = absent (après clôture).
- À l'ouverture de l'émargement, la session administrateur se **verrouille automatiquement** :
  les agents ne peuvent pas accéder au reste. Elle se verrouille aussi après 15 min d'inactivité.
- Une manœuvre clôturée ne se modifie que par **correction exceptionnelle** (motif obligatoire,
  tracée dans le journal et dans le PDF).
- Le taux de présence est calculé sur les **participations attendues** : un agent non convoqué
  n'est jamais compté absent.

## Sauvegardes (recommandé chaque trimestre)

**Paramètres & sauvegarde → Télécharger une sauvegarde complète** : un fichier `.json` contenant tout
(agents, manœuvres, signatures, journal). Copiez-le sur un ordinateur ou une clé USB.
En cas de changement de tablette : installez l'application puis **Restaurer une sauvegarde**.
Depuis chez vous, la même fonction permet de télécharger une sauvegarde à partir des données en ligne.

## Fin d'année

1. **Export annuel → Générer le PDF annuel** et conservez-le.
2. Facultatif : **Archives → Supprimer cette année** (confirmation obligatoire, définitif, les agents
   sont conservés).

## Tester sur un PC Windows (facultatif)

Clic droit sur `tester-sur-ce-pc.ps1` → *Exécuter avec PowerShell*, puis ouvrez
<http://localhost:8765/>. (Pour essayer uniquement. Les données de test restent dans ce navigateur.)

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `css/`, `js/app.js` | Interface |
| `js/db.js` | Stockage sur l'appareil (hors ligne) |
| `js/sync.js` | Envoi vers l'espace en ligne / consultation à distance |
| `js/pdf.js`, `js/reports.js` | Génération des PDF et des fichiers Excel (CSV), sans Internet |
| `js/config.js` | **À remplir** : identifiants du projet Firebase |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installation sur la tablette et mode hors ligne |
| `firestore.rules` | Règles de sécurité de la base en ligne (à coller dans Firebase) |
