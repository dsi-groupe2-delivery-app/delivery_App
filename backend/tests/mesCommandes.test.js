// Tests US22 (le client consulte l'état de ses commandes), sur une base MongoDB en mémoire.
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

const API = "/api/commandes";

// Un client connecté (appeler) et son compte en base (moi).
async function clientConnecte(email = "amira@mail.com") {
  const appeler = await connecter(baseUrl, "client", email);
  const moi = await User.findOne({ email });
  return { appeler, moi };
}

test("US22 accès : visiteur 401, livreur et agent 403", async () => {
  assert.strictEqual((await navigateur(baseUrl)("GET", API)).status, 401);
  for (const role of ["livreur", "admin"]) {
    const appeler = await connecter(baseUrl, role);
    assert.strictEqual((await appeler("GET", API)).status, 403);
  }
});

test("US22 aucune commande : liste vide", async () => {
  const { appeler } = await clientConnecte();
  const reponse = await appeler("GET", API);
  assert.strictEqual(reponse.status, 200);
  assert.deepStrictEqual(reponse.body, []);
});

test("US22 numéro, date, montant et statut de chaque commande", async () => {
  const { appeler, moi } = await clientConnecte();
  const commande = await creerCommande(moi, { statut: "en_preparation" });

  const [resume] = (await appeler("GET", API)).body;
  assert.strictEqual(resume.numero, commande.numero);
  assert.strictEqual(resume.statut, "en_preparation");
  assert.strictEqual(resume.libelleStatut, "En préparation");
  assert.strictEqual(resume.total, 31);
  assert.strictEqual(resume.nombreArticles, 3);
  assert.ok(resume.creeeLe);
});

test("US22 seulement ses commandes payées, les plus récentes d'abord", async () => {
  const { appeler, moi } = await clientConnecte();
  const autre = await User.create({
    nom: "Mansour",
    prenom: "Karim",
    email: "karim@mail.com",
    telephone: "22111111",
    passwordHash: "hash-de-test",
    role: "client",
  });
  const ancienne = await creerCommande(moi, { statut: "livree", creeeLe: new Date("2026-11-20") });
  const recente = await creerCommande(moi, { statut: "payee", creeeLe: new Date("2026-11-28") });
  await creerCommande(moi, { statut: "en_attente_paiement" }); // paiement pas encore fait
  await creerCommande(moi, { statut: "annulee" }); // paiement abandonné
  await creerCommande(autre, { statut: "payee" }); // commande d'un autre client

  const { body } = await appeler("GET", API);
  assert.deepStrictEqual(body.map((c) => c.numero), [recente.numero, ancienne.numero]);
});

test("US22 le statut affiché suit les changements de l'agent et du livreur", async () => {
  const { appeler, moi } = await clientConnecte();
  const commande = await creerCommande(moi, { statut: "payee" });

  for (const statut of ["en_preparation", "prete", "en_livraison", "livree"]) {
    await Commande.updateOne({ _id: commande._id }, { statut });
    const [resume] = (await appeler("GET", API)).body;
    assert.strictEqual(resume.statut, statut);
  }
});
