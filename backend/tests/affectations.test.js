// Tests US19 (l'agent marque une commande prête puis l'affecte à un livreur), sur une base MongoDB en mémoire.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const app = require("../src/app");
const User = require("../src/models/User");
const Commande = require("../src/models/Commande");
const { navigateurHtml, connecterBackOffice, creerCommande, texteBrut } = require("./aide-backoffice");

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

const LISTE = "/admin/commandes/a-affecter";
const affecter = (commande) => `/admin/commandes/${commande.numero}/affecter`;

// Crée un compte livreur (actif par défaut), sans le connecter.
function creerLivreur(prenom, actif = true) {
  return User.create({
    nom: "Ben Ali",
    prenom,
    email: `${prenom.toLowerCase()}@livreur.com`,
    telephone: "55000000",
    passwordHash: "hash-de-test",
    role: "livreur",
    actif,
  });
}

// Un agent connecté, un client et une commande dans le statut demandé.
async function situation(statut) {
  const { appeler: agent } = await connecterBackOffice(baseUrl, "admin");
  const client = await User.create({
    nom: "Mansour",
    prenom: "Karim",
    email: "karim@mail.com",
    telephone: "22111111",
    passwordHash: "hash-de-test",
    role: "client",
  });
  const commande = await creerCommande(client, { statut });
  return { agent, commande };
}

// ---------- Index (Cosmos DB) ----------

test("US19 index : les commandes d'un livreur ont leur index (tri par date, US26)", async () => {
  const cles = (await Commande.collection.indexes()).map((i) => JSON.stringify(i.key));
  assert.ok(cles.includes(JSON.stringify({ livreur: 1, createdAt: -1 })));
});

// ---------- Accès ----------

test("US19 accès : visiteur redirigé, client et livreur refusés (403), rien n'est modifié", async () => {
  const { appeler: client, utilisateur } = await connecterBackOffice(baseUrl, "client");
  const { appeler: livreur, utilisateur: compteLivreur } = await connecterBackOffice(baseUrl, "livreur");
  const commande = await creerCommande(utilisateur, { statut: "prete" });

  const visiteur = await navigateurHtml(baseUrl)("GET", LISTE);
  assert.strictEqual(visiteur.status, 302);

  for (const appeler of [client, livreur]) {
    assert.strictEqual((await appeler("GET", LISTE)).status, 403);
    assert.strictEqual((await appeler("POST", affecter(commande), { livreurId: String(compteLivreur._id) })).status, 403);
  }
  const apres = await Commande.findById(commande._id);
  assert.strictEqual(apres.statut, "prete");
  assert.strictEqual(apres.livreur, null);
});

// ---------- Liste ----------

test("US19 liste : commandes en préparation et prêtes, pas les commandes payées", async () => {
  const { agent, commande: enPreparation } = await situation("en_preparation");
  const client = await User.findOne({ role: "client" });
  const prete = await creerCommande(client, { statut: "prete" });
  const payee = await creerCommande(client, { statut: "payee" });

  const page = await agent("GET", LISTE);
  assert.strictEqual(page.status, 200);
  assert.match(page.text, new RegExp(enPreparation.numero));
  assert.match(page.text, new RegExp(prete.numero));
  assert.doesNotMatch(page.text, new RegExp(payee.numero));
  assert.match(page.text, /Marquer prête/);
  assert.match(page.text, new RegExp(`${prete.numero}/affecter`));
});

test("US19 liste vide : messages informatifs", async () => {
  const { appeler: agent } = await connecterBackOffice(baseUrl, "admin");
  const page = await agent("GET", LISTE);
  assert.match(page.text, /Aucune commande en préparation/);
  assert.match(page.text, /Aucune commande prête à affecter/);
});

// ---------- Marquer prête ----------

test("US19 marquer prête : « En préparation » devient « Prête », avec l'historique", async () => {
  const { agent, commande } = await situation("en_preparation");

  const reponse = await agent("POST", `/admin/commandes/${commande.numero}/prete`, {});
  assert.strictEqual(reponse.status, 302);
  assert.strictEqual(reponse.location, LISTE);

  const apres = await Commande.findById(commande._id);
  assert.strictEqual(apres.statut, "prete");
  assert.strictEqual(apres.historique.at(-1).statut, "prete");

  const page = await agent("GET", LISTE);
  assert.match(texteBrut(page.text), /prête : vous pouvez l'affecter/);
});

test("US19 marquer prête : refusé si la commande n'est pas en préparation", async () => {
  const { agent, commande } = await situation("payee");

  await agent("POST", `/admin/commandes/${commande.numero}/prete`, {});
  assert.strictEqual((await Commande.findById(commande._id)).statut, "payee");

  const page = await agent("GET", LISTE);
  assert.match(page.text, /Seule une commande en préparation peut être marquée prête/);
});

// ---------- Formulaire ----------

test("US19 formulaire : seuls les livreurs actifs sont proposés", async () => {
  const { agent, commande } = await situation("prete");
  await creerLivreur("Nizar");
  await creerLivreur("Walid", false);

  const page = await agent("GET", affecter(commande));
  assert.strictEqual(page.status, 200);
  assert.match(page.text, new RegExp(`Affecter la commande ${commande.numero}`));
  assert.match(page.text, /Nizar Ben Ali/);
  assert.doesNotMatch(page.text, /Walid/);
});

test("US19 formulaire : nombre de livraisons en cours de chaque livreur", async () => {
  const { agent, commande } = await situation("prete");
  const nizar = await creerLivreur("Nizar");
  await creerLivreur("Sami");
  const client = await User.findOne({ role: "client" });
  await creerCommande(client, { statut: "en_livraison", livreur: nizar._id });
  await creerCommande(client, { statut: "en_livraison", livreur: nizar._id });
  await creerCommande(client, { statut: "livree", livreur: nizar._id }); // déjà livrée : pas comptée

  const texte = (await agent("GET", affecter(commande))).text.replace(/\s+/g, " ");
  assert.match(texte, /Nizar Ben Ali.*?2 livraisons en cours/);
  assert.match(texte, /Sami Ben Ali.*?0 livraison en cours/);
});

test("US19 formulaire : commande non prête renvoyée à la liste, numéro inconnu en 404", async () => {
  const { agent, commande } = await situation("en_preparation");

  const nonPrete = await agent("GET", affecter(commande));
  assert.strictEqual(nonPrete.status, 302);
  assert.strictEqual(nonPrete.location, LISTE);

  const inconnue = await agent("GET", "/admin/commandes/CMD-INCONNUE/affecter");
  assert.strictEqual(inconnue.status, 404);
  assert.match(inconnue.text, /Commande introuvable/);
});

// ---------- Affectation ----------

test("US19 affectation valide : livreur associé, « En livraison », date, historique et message", async () => {
  const { agent, commande } = await situation("prete");
  const livreur = await creerLivreur("Nizar");

  const reponse = await agent("POST", affecter(commande), { livreurId: String(livreur._id) });
  assert.strictEqual(reponse.status, 302);
  assert.strictEqual(reponse.location, LISTE);

  const apres = await Commande.findById(commande._id);
  assert.strictEqual(apres.statut, "en_livraison");
  assert.ok(apres.livreur.equals(livreur._id));
  assert.ok(apres.affecteeLe instanceof Date);
  assert.strictEqual(apres.historique.at(-1).statut, "en_livraison");

  const page = await agent("GET", LISTE);
  assert.match(page.text, new RegExp(`Commande ${commande.numero} affectée à Nizar Ben Ali`));
});

test("US19 livreur absent, inactif ou qui n'est pas livreur : refusé (400), rien n'est modifié", async () => {
  const { agent, commande } = await situation("prete");
  const inactif = await creerLivreur("Walid", false);
  const client = await User.findOne({ role: "client" });

  const cas = [
    [{}, /Choisissez un livreur/],
    [{ livreurId: "abc" }, /Choisissez un livreur/],
    [{ livreurId: String(inactif._id) }, /Choisissez un livreur actif/],
    [{ livreurId: String(client._id) }, /Choisissez un livreur actif/],
  ];
  for (const [corps, message] of cas) {
    const reponse = await agent("POST", affecter(commande), corps);
    assert.strictEqual(reponse.status, 400);
    assert.match(reponse.text, message);
  }

  const apres = await Commande.findById(commande._id);
  assert.strictEqual(apres.statut, "prete");
  assert.strictEqual(apres.livreur, null);
});

test("US19 une commande n'est affectée qu'à un seul livreur", async () => {
  const { agent, commande } = await situation("prete");
  const nizar = await creerLivreur("Nizar");
  const walid = await creerLivreur("Walid");

  await agent("POST", affecter(commande), { livreurId: String(nizar._id) });
  const deuxieme = await agent("POST", affecter(commande), { livreurId: String(walid._id) });
  assert.strictEqual(deuxieme.status, 302);

  const apres = await Commande.findById(commande._id);
  assert.ok(apres.livreur.equals(nizar._id));

  const page = await agent("GET", LISTE);
  assert.match(page.text, /Cette commande ne peut plus être affectée \(statut : En livraison\)/);
});

test("US19 deux affectations en même temps : une seule passe", async () => {
  const { agent, commande } = await situation("prete");
  const nizar = await creerLivreur("Nizar");
  const walid = await creerLivreur("Walid");

  await Promise.all([
    agent("POST", affecter(commande), { livreurId: String(nizar._id) }),
    agent("POST", affecter(commande), { livreurId: String(walid._id) }),
  ]);

  const apres = await Commande.findById(commande._id);
  assert.strictEqual(apres.statut, "en_livraison");
  assert.strictEqual(apres.historique.filter((h) => h.statut === "en_livraison").length, 1);
});
