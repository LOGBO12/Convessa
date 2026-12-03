# Envoi de messages

Tous les exemples requièrent le header `X-Api-Key` avec votre clé.

## Message texte

```
POST /api/v1/send
```

```json
{
  "to": "229xxxxxxxxx",
  "message": "Votre commande a été confirmée."
}
```

Réponse **202 Accepted** :

```json
{
  "success": true,
  "status": "queued",
  "from": "229xxxxxxxx",
  "messageId": "b7e1f3a2-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "to": "229xxxxxxxxx@s.whatsapp.net",
  "messages": [
    { "to": "229xxxxxxxxx@s.whatsapp.net", "messageId": "b7e1f3a2-...", "toType": "contact" }
  ]
}
```

Le code `202` signifie que le message est accepté et en cours d'envoi. Le champ `messageId` permet de suivre le statut réel.

## Diffusion à plusieurs destinataires

Passez un tableau dans `to` pour envoyer le même message à plusieurs contacts. Chaque destinataire reçoit un message individuel. Maximum 50 destinataires par appel.

```json
{
  "to": ["229xxxxxxxxx", "229yyyyyyyyy", "229zzzzzzzzz"],
  "message": "Notre boutique est ouverte ce samedi de 9h à 18h."
}
```

La réponse contient un `messageId` distinct pour chaque destinataire dans le tableau `messages`.

## Envoyer dans un groupe

Utilisez le `groupId` (UUID retourné par `POST /api/v1/groups`) à la place d'un numéro :

```json
{
  "to": "e3c1f9a0-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "message": "Rappel : réunion demain à 9h."
}
```

## Messages avec menu interactif

Les messages interactifs affichent un bouton **"Voir les options"** qui ouvre un menu déroulant. Quand un contact sélectionne une option, vous recevez un événement `button.clicked` via webhook.

> **Note** : Convessa utilise le format `listMessage` (menu déroulant WhatsApp), qui fonctionne sur tous les clients. L'ancien format à boutons en ligne (`buttonsMessage`) est bloqué par WhatsApp sur les comptes non-Business officiels depuis 2023.

```
POST /api/v1/send
X-Api-Key: pk_convessa_...
```

```json
{
  "to": "229xxxxxxxxx",
  "buttons": {
    "body": "Votre commande #1234 est prête. Que souhaitez-vous faire ?",
    "footer": "Service client Convessa",
    "buttons": [
      { "id": "confirm",    "text": "Confirmer la livraison" },
      { "id": "reschedule", "text": "Reprogrammer" },
      { "id": "cancel",     "text": "Annuler" }
    ]
  }
}
```

### Paramètres de l'objet `buttons`

| Champ | Type | Requis | Description |
|---|---|---|---|
| `body` | string | Oui | Texte principal du message |
| `footer` | string | Non | Texte secondaire en bas du message |
| `buttons` | array | Oui | Liste des options (1 à 10 maximum) |
| `buttons[].id` | string | Oui | Identifiant unique de l'option (retourné dans le webhook) |
| `buttons[].text` | string | Oui | Texte affiché dans le menu |

### Réponse

```json
{
  "success": true,
  "status": "queued",
  "messageId": "b7e1f3a2-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
}
```

### Recevoir les sélections via webhook

Quand un contact sélectionne une option dans le menu, Convessa envoie un événement `button.clicked` à vos webhooks configurés :

```json
{
  "event": "button.clicked",
  "tenantId": "votre-tenant-id",
  "from": "229xxxxxxxxx@s.whatsapp.net",
  "buttonId": "confirm",
  "buttonText": "Confirmer la livraison",
  "messageId": "3EB0xxxxxxxxxxxx",
  "timestamp": "2026-07-25T10:05:00.000Z"
}
```

Utilisez `buttonId` pour identifier quelle action déclencher dans votre application.

### Exemple complet Node.js

```javascript
// 1. Envoyer un message avec menu interactif
const response = await fetch('https://convessa.epac-uac-optica-chapter.bj/api/v1/send', {
  method: 'POST',
  headers: {
    'X-Api-Key': 'pk_convessa_votre_cle',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    to: '22990000000',
    buttons: {
      body: 'Confirmez-vous votre rendez-vous de demain à 10h ?',
      footer: 'Répondez en sélectionnant une option',
      buttons: [
        { id: 'oui', text: 'Oui, confirmé' },
        { id: 'non', text: 'Non, annuler' },
      ],
    },
  }),
});
const { messageId } = await response.json();

// 2. Recevoir la réponse dans votre webhook
app.post('/webhook', (req, res) => {
  const { event, buttonId, from } = req.body;
  if (event === 'button.clicked') {
    if (buttonId === 'oui') {
      console.log(`${from} a confirmé son rendez-vous`);
      // → Envoyer un message de confirmation
    } else if (buttonId === 'non') {
      console.log(`${from} a annulé son rendez-vous`);
      // → Annuler dans votre système
    }
  }
  res.sendStatus(200);
});
```

### Exemple Python

```python
import requests

response = requests.post(
    'https://convessa.epac-uac-optica-chapter.bj/api/v1/send',
    headers={'X-Api-Key': 'pk_convessa_votre_cle'},
    json={
        'to': '22990000000',
        'buttons': {
            'body': 'Évaluez notre service',
            'footer': 'Votre avis compte',
            'buttons': [
                {'id': 'excellent', 'text': 'Excellent'},
                {'id': 'moyen',     'text': 'Moyen'},
                {'id': 'mauvais',   'text': 'À améliorer'},
            ],
        },
    },
)
print(response.json())
```

## Envoi avec média

Ajoutez l'objet `media` à votre requête. Vous pouvez combiner texte et média.

Champs de l'objet `media` :

| Champ | Type | Requis | Description |
|---|---|---|---|
| `type` | string | Oui | `image`, `video`, `audio` ou `document` |
| `mime` | string | Oui | Type MIME exact du fichier |
| `url` | string | Soit `url` soit `base64` | URL publique accessible |
| `base64` | string | Soit `url` soit `base64` | Contenu encodé en base64 |
| `name` | string | Non | Nom du fichier (recommandé pour `document`) |

### Limites par type

| Type | Formats | Taille max |
|---|---|---|
| `image` | JPEG, PNG | 5 MB |
| `video` | MP4 (H.264, audio AAC) | 16 MB |
| `audio` | MP3, M4A, OGG, Opus | 16 MB |
| `document` | PDF, Word, Excel, PowerPoint, ZIP, TXT | 100 MB |

### Image par URL

```json
{
  "to": "229xxxxxxxxx",
  "message": "Voici le plan de livraison.",
  "media": {
    "type": "image",
    "mime": "image/jpeg",
    "url": "https://cdn.example.com/carte.jpg"
  }
}
```

### Document PDF par URL

```json
{
  "to": "229xxxxxxxxx",
  "message": "Votre facture est en pièce jointe.",
  "media": {
    "type": "document",
    "mime": "application/pdf",
    "url": "https://cdn.example.com/facture.pdf",
    "name": "facture-2026.pdf"
  }
}
```

### Document par base64

```json
{
  "to": "229xxxxxxxxx",
  "media": {
    "type": "document",
    "mime": "application/pdf",
    "base64": "JVBERi0xLjQKJeLjz9MKN...",
    "name": "rapport.pdf"
  }
}
```

## Suivi du statut

Le statut réel d'un message arrive après la réponse `202`. Trois méthodes disponibles.

### Polling

```
GET /api/v1/send/status/{messageId}
```

```json
{
  "success": true,
  "messageId": "b7e1f3a2-...",
  "status": "sent",
  "to": "229xxxxxxxxx@s.whatsapp.net",
  "toType": "contact",
  "hasMedia": false,
  "waMessageId": "3EB0xxxxxxxxxxxx",
  "createdAt": "2026-07-25T10:00:00.000Z",
  "sentAt": "2026-07-25T10:00:03.000Z"
}
```

Valeurs de `status` : `queued` · `sent` · `delivered` · `failed`

En cas d'échec, les champs `errorCode` et `errorMessage` sont présents.

### Webhook

Convessa supporte **plusieurs webhooks** par compte. Chaque webhook peut écouter des événements spécifiques ou tous les événements.

Configurez vos webhooks depuis votre dashboard → **Webhook**.

#### Événements disponibles

| Événement | Déclencheur |
|---|---|
| `message.sent` | Message confirmé envoyé par WhatsApp |
| `message.failed` | Échec d'envoi du message |
| `button.clicked` | Un contact a cliqué sur un bouton |
| `tenant.connected` | Session WhatsApp connectée et clé API générée |

#### Payload `message.sent`

```json
{
  "event": "message.sent",
  "messageId": "b7e1f3a2-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "tenantId": "votre-tenant-id",
  "to": "229xxxxxxxxx@s.whatsapp.net",
  "waMessageId": "3EB0xxxxxxxxxxxx"
}
```

#### Payload `message.failed`

```json
{
  "event": "message.failed",
  "messageId": "b7e1f3a2-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "tenantId": "votre-tenant-id",
  "to": "229xxxxxxxxx@s.whatsapp.net",
  "error": "Description de l'erreur"
}
```

#### Payload `button.clicked`

```json
{
  "event": "button.clicked",
  "tenantId": "votre-tenant-id",
  "from": "229xxxxxxxxx@s.whatsapp.net",
  "buttonId": "btn_confirm",
  "buttonText": "Confirmer",
  "messageId": "3EB0xxxxxxxxxxxx",
  "timestamp": "2026-07-25T10:00:03.000Z"
}
```

#### Headers envoyés par Convessa

Chaque requête webhook contient ces headers :

| Header | Description |
|---|---|
| `X-Convessa-Event` | Type d'événement (ex: `message.sent`) |
| `X-Convessa-Signature` | Signature HMAC SHA-256 pour vérifier l'authenticité |
| `X-Convessa-Delivery` | Timestamp Unix de l'envoi |
| `User-Agent` | `Convessa-Webhook/2.0` |

#### Vérifier la signature (recommandé)

```javascript
const crypto = require('crypto');

function verifySignature(payload, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}

// Dans votre handler Express :
app.post('/webhook', (req, res) => {
  const sig = req.headers['x-convessa-signature'];
  if (!verifySignature(req.body, sig, process.env.WEBHOOK_SECRET)) {
    return res.status(401).json({ error: 'Signature invalide' });
  }
  const { event, messageId, status } = req.body;
  console.log(`Événement reçu : ${event} pour le message ${messageId}`);
  res.sendStatus(200); // ← répondre 2xx en moins de 10 secondes
});
```

#### Gérer les webhooks via l'API

**Lister vos webhooks**

```
GET /api/v1/tenants/me/webhooks
Authorization: Bearer {firebaseToken}
```

**Créer un webhook**

```
POST /api/v1/tenants/me/webhooks
Authorization: Bearer {firebaseToken}
```

```json
{
  "name": "Mon app Zapier",
  "url": "https://hooks.zapier.com/hooks/catch/xxx/yyy/",
  "events": ["message.sent", "message.failed"],
  "active": true
}
```

Passez `"events": null` pour recevoir **tous les événements**.

**Modifier un webhook**

```
PATCH /api/v1/tenants/me/webhooks/{webhookId}
Authorization: Bearer {firebaseToken}
```

**Supprimer un webhook**

```
DELETE /api/v1/tenants/me/webhooks/{webhookId}
Authorization: Bearer {firebaseToken}
```

**Tester un webhook**

```
POST /api/v1/tenants/me/webhooks/{webhookId}/test
Authorization: Bearer {firebaseToken}
```

Envoie un payload de test `webhook.test` à l'URL configurée.

**Historique des appels**

```
GET /api/v1/tenants/me/webhook/logs?limit=50
Authorization: Bearer {firebaseToken}
```

#### Bonnes pratiques

- Répondez toujours **HTTP 2xx** dans les **10 secondes** - sinon Convessa considère l'appel comme échoué.
- Utilisez HTTPS pour sécuriser les données en transit.
- Vérifiez la signature `X-Convessa-Signature` pour rejeter les requêtes non authentifiées.
- Rendez votre endpoint **idempotent** - un même événement peut être reçu plusieurs fois en cas de retry.

### Socket.io

```javascript
import { io } from 'socket.io-client';

const socket = io(process.env.CONVESSA_API_URL);

socket.on('message_status', (data) => {
  // data: { messageId, status, to, waMessageId }
  console.log(data.messageId, data.status); // "sent" | "failed"
});
```

## Historique des envois

```
GET /api/v1/send/history?limit=50
```

Retourne vos derniers messages (max 200 par appel).

```json
{
  "success": true,
  "count": 3,
  "messages": [
    {
      "messageId": "b7e1f3a2-...",
      "to": "229xxxxxxxxx@s.whatsapp.net",
      "toType": "contact",
      "status": "sent",
      "hasMedia": false,
      "createdAt": "2026-07-25T10:00:00.000Z",
      "sentAt": "2026-07-25T10:00:03.000Z"
    }
  ]
}
```
