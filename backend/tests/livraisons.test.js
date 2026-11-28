// Tests US26 (le livreur consulte les commandes qui lui sont affectées), sur une base MongoDB en mémoire.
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

const API = "/api/livreur/commandes";

// Un livreur connecté (appeler) et son compte en base (moi).
async function livreurConnecte(email = "nizar@livreur.com") {
  const appeler = await connecter(baseUrl, "livreur", email);
  const moi = await User.findOne({ email });
  return { appeler, moi };
}

// Le client des commandes de test.
const unClient = () =>
  User.create({
    nom: "Mansour",
    prenom: "Karim",
    email: "karim@mail.com",
    telephone: "22111111",
    passwordHash: "hash-de-test",
    role: "client",
  });

test("US26 accès : visiteur 401, client et agent 403", async () => {
  assert.strictEqual((await navigateur(baseUrl)("GET", API)).status, 401);
  for (const role of ["client", "admin"]) {
    const appeler = await connecter(baseUrl, role);
    assert.strictEqual((await appeler("GET", API)).status, 403);
  }
});

test("US26 aucune commande : listes vides", async () => {
  const { appeler } = await livreurConnecte();
  const reponse = await appeler("GET", API);
  assert.strictEqual(reponse.status, 200);
  assert.deepStrictEqual(reponse.body, { aLivrer: [], livrees: [] });
});

test("US26 le livreur ne voit que ses commandes, à livrer puis livrées", async () => {
  const { appeler, moi } = await livreurConnecte();
  const autre = await User.create({
    nom: "Trabelsi",
    prenom: "Walid",
    email: "walid@livreur.com",
    telephone: "55222222",
    passwordHash: "hash-de-test",
    role: "livreur",
  });
  const client = await unClient();

  const aLivrer = await creerCommande(client, { statut: "en_livraison", livreur: moi._id });
  const livree = await creerCommande(client, { statut: "livree", livreur: moi._id });
  await creerCommande(client, { statut: "en_livraison", livreur: autre._id }); // celle d'un autre livreur
  await creerCommande(client, { statut: "prete" }); // pas encore affectée

  const { body } = await appeler("GET", API);
  assert.deepStrictEqual(body.aLivrer.map((c) => c.numero), [aLivrer.numero]);
  assert.deepStrictEqual(body.livrees.map((c) => c.numero), [livree.numero]);
});

test("US26 les plus récentes d'abord", async () => {
  const { appeler, moi } = await livreurConnecte();
  const client = await unClient();
  const ancienne = await creerCommande(client, { statut: "en_livraison", livreur: moi._id, creeeLe: new Date("2026-11-20") });
  const recente = await creerCommande(client, { statut: "en_livraison", livreur: moi._id, creeeLe: new Date("2026-11-28") });

  const { body } = await appeler("GET", API);
  assert.deepStrictEqual(body.aLivrer.map((c) => c.numero), [recente.numero, ancienne.numero]);
});

test("US26 commande à livrer : client, téléphone, adresse, total et articles, sans e-mail", async () => {
  const { appeler, moi } = await livreurConnecte();
  const client = await unClient();
  await creerCommande(client, { statut: "en_livraison", livreur: moi._id });

  const [commande] = (await appeler("GET", API)).body.aLivrer;
  assert.strictEqual(commande.client, "Karim Mansour");
  assert.strictEqual(commande.telephone, "22000000");
  assert.strictEqual(commande.adresse, "5 avenue Habib Bourguiba, 1000 Tunis");
  assert.strictEqual(commande.total, 31);
  assert.deepStrictEqual(commande.lignes[0], { nom: "Pizza", quantite: 2, choix: [] });
  assert.deepStrictEqual(commande.lignes[1].choix, ["Boisson : Jus d'orange"]);
  assert.ok(!JSON.stringify(commande).includes("karim@mail.com"));
});

test("US26 commande livrée : sans téléphone ni instructions (minimisation des données)", async () => {
  const { appeler, moi } = await livreurConnecte();
  const client = await unClient();
  await creerCommande(client, { statut: "livree", livreur: moi._id });

  const [commande] = (await appeler("GET", API)).body.livrees;
  assert.deepStrictEqual(Object.keys(commande).sort(), ["adresse", "client", "numero", "total"]);
});

test("US26 seulement les 20 dernières commandes livrées", async () => {
  const { appeler, moi } = await livreurConnecte();
  const client = await unClient();
  for (let i = 0; i < 22; i++) await creerCommande(client, { statut: "livree", livreur: moi._id });

  const { body } = await appeler("GET", API);
  assert.strictEqual(body.livrees.length, 20);
});
