import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webpush = require("web-push");

const keys = webpush.generateVAPIDKeys();
console.log("Cole no Netlify / .env.local:\n");
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("VAPID_SUBJECT=mailto:voce@exemplo.com");
