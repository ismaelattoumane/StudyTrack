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

## Limites

- Données jusqu'à environ 6 Mo (largement suffisant pour des notes et des chapitres).
- Un seul utilisateur par phrase secrète. Pas de fusion automatique : si vous modifiez deux appareils sans synchroniser,
  l'application vous demande quelle version garder.
- Gratuit dans les limites du plan Cloudflare Workers et KV (très au-dessus d'un usage personnel).
id = "de5c0d8165c145b2a568375d90361046"
