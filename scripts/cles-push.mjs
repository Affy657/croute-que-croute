const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const pub = Buffer.from(await crypto.subtle.exportKey("raw", pair.publicKey)).toString("base64url");
const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);

console.log(`Clés des notifications, à poser une seule fois : après un changement, un téléphone met jusqu'à un jour à se réabonner.

VAPID_PUBLIC=${pub}
VAPID_PRIVATE=${d}

En ligne : npx wrangler secret put VAPID_PUBLIC, puis npx wrangler secret put VAPID_PRIVATE, en collant chaque valeur.
En local : ajouter les deux lignes à .dev.vars.
Ne garder la clé privée nulle part ailleurs.`);
