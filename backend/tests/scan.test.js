const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const app = require("../src/app");
const User = require("../src/models/User");
const Commande = require("../src/models/Commande");
const { navigateur, connecter } = require("./aide-api");
const { creerCommande } = require("./aide-backoffice");

let mongod;
let server;
let baseUrl;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([User.init(), Commande.init()]);
  server = app.listen(0);
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Commande.deleteMany({})]);
});

async function clientAvecCommande(email, statut = "en_livraison") {
  const appeler = await connecter(baseUrl, "client", email);
  const client = await User.findOne({ email });
  const commande = await creerCommande(client, { statut, codeQr: `code-${email}` });
  return { appeler, commande };
}

test("US25 scan valide : la commande passe « Livrée » avec un message de confirmation", async () => {
  const { appeler, commande } = await clientAvecCommande("arij@mail.com");

  const reponse = await appeler("POST", "/api/commandes/scan", { code: commande.codeQr });
  assert.strictEqual(reponse.status, 200);
  assert.strictEqual(reponse.body.numero, commande.numero);
  assert.strictEqual(reponse.body.libelleStatut, "Livrée");

  const enBase = await Commande.findById(commande._id);
  assert.strictEqual(enBase.statut, "livree");
  assert.strictEqual(enBase.historique.at(-1).statut, "livree");
});

test("US25 une commande déjà livrée ne peut pas être confirmée une deuxième fois", async () => {
  const { appeler, commande } = await clientAvecCommande("arij@mail.com");

  assert.strictEqual((await appeler("POST", "/api/commandes/scan", { code: commande.codeQr })).status, 200);
  const seconde = await appeler("POST", "/api/commandes/scan", { code: commande.codeQr });
  assert.strictEqual(seconde.status, 409);
  assert.match(seconde.body.message, /déjà été confirmée/);
});

test("US25 QR code inconnu ou vide : message d'erreur", async () => {
  const { appeler } = await clientAvecCommande("arij@mail.com");

  const inconnu = await appeler("POST", "/api/commandes/scan", { code: "code-qui-n-existe-pas" });
  assert.strictEqual(inconnu.status, 404);
  assert.strictEqual(inconnu.body.message, "QR code invalide ou inconnu");

  const vide = await appeler("POST", "/api/commandes/scan", { code: "" });
  assert.strictEqual(vide.status, 400);
});

test("US25 le QR code d'un autre client ne confirme pas sa commande", async () => {
  const { commande } = await clientAvecCommande("arij@mail.com");
  const { appeler: autre } = await clientAvecCommande("autre@mail.com");

  const reponse = await autre("POST", "/api/commandes/scan", { code: commande.codeQr });
  assert.strictEqual(reponse.status, 403);
  assert.strictEqual((await Commande.findById(commande._id)).statut, "en_livraison");
});

test("US25 seule une commande en livraison peut être confirmée", async () => {
  const { appeler, commande } = await clientAvecCommande("arij@mail.com", "prete");

  const reponse = await appeler("POST", "/api/commandes/scan", { code: commande.codeQr });
  assert.strictEqual(reponse.status, 409);
  assert.match(reponse.body.message, /pas encore en livraison/);
  assert.strictEqual((await Commande.findById(commande._id)).statut, "prete");
});

test("US25 accès : visiteur 401, agent et livreur 403", async () => {
  const { commande } = await clientAvecCommande("arij@mail.com");
  const agent = await connecter(baseUrl, "admin");
  const livreur = await connecter(baseUrl, "livreur");

  assert.strictEqual((await navigateur(baseUrl)("POST", "/api/commandes/scan", { code: commande.codeQr })).status, 401);
  assert.strictEqual((await agent("POST", "/api/commandes/scan", { code: commande.codeQr })).status, 403);
  assert.strictEqual((await livreur("POST", "/api/commandes/scan", { code: commande.codeQr })).status, 403);
  assert.strictEqual((await Commande.findById(commande._id)).statut, "en_livraison");
});
