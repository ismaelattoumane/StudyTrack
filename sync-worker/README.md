# Synchronisation StudyTrack (Cloudflare Workers, gratuit)

Les données sont **chiffrées dans votre navigateur** avant l'envoi. Cloudflare ne stocke que du texte illisible.
Il n'y a pas de compte : c'est votre **phrase secrète** qui identifie vos données. Elle ne peut pas être récupérée si vous la perdez.

## Installation (une seule fois)

Prérequis : un compte Cloudflare gratuit (https://dash.cloudflare.com/sign-up).

```bash
cd sync-worker
npx wrangler login
npx wrangler kv namespace create DATA
```

Copiez l'`id` affiché dans `wrangler.toml` (ligne `id = "..."`), puis :

```bash
npx wrangler deploy
```

Wrangler affiche l'adresse du serveur, du type `https://studytrack-sync.votre-nom.workers.dev`.

## Utilisation dans StudyTrack

Paramètres → Synchronisation : collez l'adresse du serveur et choisissez une phrase secrète d'au moins 12 caractères
(la même sur chaque appareil). Cliquez sur « Se connecter ».

## Assistant IA (gratuit)

Le même serveur héberge l'assistant (page « 🤖 Assistant »). Il utilise Workers AI, inclus dans le plan gratuit
de Cloudflare (10 000 « neurons » par jour, aucune clé à gérer). Après `wrangler deploy`, rien d'autre à faire :
`wrangler.toml` contient déjà `[ai] binding = "AI"`.

- Il faut avoir activé la synchronisation au moins une fois (le serveur refuse les jetons inconnus : personne d'autre ne peut user votre quota).
- 60 questions par jour au maximum.
- Le modèle se règle avec `CHAT_MODEL` dans `wrangler.toml`. Certains modèles exigent un plan payant ; gardez un modèle gratuit
  (liste : https://developers.cloudflare.com/workers-ai/models/).
- Les données envoyées (notes, planning, chapitres) ne servent qu'à répondre à la question posée.

## Notifications appli fermée (gratuit)

Le serveur envoie des notifications « push » : la veille et le matin d'une évaluation, et 10 minutes avant une séance de
révision. Un déclencheur planifié (`[triggers]` dans `wrangler.toml`) vérifie les rappels toutes les 5 minutes.

Une seule fois, dans ce dossier (`sync-worker`) :

```bash
node scripts/generate-vapid.mjs        # affiche une clé publique et une clé privée
npx wrangler secret put VAPID_PUBLIC   # colle la clé publique
npx wrangler secret put VAPID_PRIVATE  # colle la clé privée
npx wrangler deploy
```

Puis dans StudyTrack : Paramètres → « 🔔 Notifications » → Activer. Sur iPhone, l'appli doit d'abord être installée
sur l'écran d'accueil (iOS 16.4 minimum) et ouverte depuis son icône.

- Seuls l'adresse d'abonnement du téléphone et le texte des rappels (nom de l'évaluation, matière, heure) sont stockés,
  60 jours au plus. Les notes et autres données restent chiffrées.
- La liste des rappels est mise à jour quand tu ouvres l'appli : modifie un planning, rouvre l'appli et c'est à jour.

## Limites

- Données jusqu'à environ 6 Mo (largement suffisant pour des notes et des chapitres).
- Un seul utilisateur par phrase secrète. Pas de fusion automatique : si vous modifiez deux appareils sans synchroniser,
  l'application vous demande quelle version garder.
- Gratuit dans les limites du plan Cloudflare Workers et KV (très au-dessus d'un usage personnel).
id = "de5c0d8165c145b2a568375d90361046"
