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

const facture = (commande) => `/admin/commandes/${commande.numero}/facture`;

test("US20 accès : seul l'agent peut générer la facture", async () => {
  const { appeler: client, utilisateur } = await connecterBackOffice(baseUrl, "client");
  const { appeler: livreur } = await connecterBackOffice(baseUrl, "livreur");
  const commande = await creerCommande(utilisateur);

  const visiteur = await navigateurHtml(baseUrl)("GET", facture(commande));
  assert.strictEqual(visiteur.status, 302);
  assert.strictEqual(visiteur.location, "/admin/connexion");
  assert.strictEqual((await client("GET", facture(commande))).status, 403);
  assert.strictEqual((await livreur("GET", facture(commande))).status, 403);
  assert.strictEqual((await Commande.findById(commande._id)).codeQr, null);
});

test("US20 contenu : restaurant, client, numéro, date, produits, quantités, prix en TND et total", async () => {
  const { utilisateur } = await connecterBackOffice(baseUrl, "client");
  const { appeler: agent } = await connecterBackOffice(baseUrl, "admin");
  const commande = await creerCommande(utilisateur);

  const reponse = await agent("GET", facture(commande));
  assert.strictEqual(reponse.status, 200);
  const page = texteBrut(reponse.text);
  assert.ok(page.includes("Food Corner"));
  assert.ok(page.includes(`Facture de la commande ${commande.numero}`));
  assert.ok(page.includes("Sami Trabelsi"));
  assert.ok(page.includes("Date de la commande"));
  assert.ok(page.includes("Pizza"));
  assert.ok(page.includes("Menu Etudiant"));
  assert.ok(page.includes("12.500 TND"));
  assert.ok(page.includes("25.000 TND"));
  assert.ok(page.includes("31.000 TND"));
  assert.ok(page.includes("window.print()"));
});

test("US20 QR code : une image, un code unique par commande, identique à chaque impression", async () => {
  const { utilisateur } = await connecterBackOffice(baseUrl, "client");
  const { appeler: agent } = await connecterBackOffice(baseUrl, "admin");
  const premiere = await creerCommande(utilisateur);
  const seconde = await creerCommande(utilisateur, { statut: "prete" });

  const page = (await agent("GET", facture(premiere))).text;
  assert.ok(page.includes('src="data:image/png;base64,'));

  const code1 = (await Commande.findById(premiere._id)).codeQr;
  assert.ok(code1);
  assert.ok(page.includes(code1));
  assert.ok((await Commande.findById(premiere._id)).factureLe);

  await agent("GET", facture(premiere));
  assert.strictEqual((await Commande.findById(premiere._id)).codeQr, code1);

  await agent("GET", facture(seconde));
  const code2 = (await Commande.findById(seconde._id)).codeQr;
  assert.ok(code2);
  assert.notStrictEqual(code1, code2);
  assert.strictEqual((await Commande.findOne({ codeQr: code2 })).numero, seconde.numero);
});

test("US20 statuts : facture refusée pour une commande non payée ou annulée", async () => {
  const { utilisateur } = await connecterBackOffice(baseUrl, "client");
  const { appeler: agent } = await connecterBackOffice(baseUrl, "admin");

  for (const statut of ["en_attente_paiement", "annulee"]) {
    const commande = await creerCommande(utilisateur, { statut, payeeLe: null });
    const reponse = await agent("GET", facture(commande));
    assert.strictEqual(reponse.status, 409);
    assert.ok(texteBrut(reponse.text).includes("La facture n'est disponible que pour une commande payée"));
    assert.strictEqual((await Commande.findById(commande._id)).codeQr, null);
  }
});

test("US20 bouton : « Imprimer la facture » sur le détail d'une commande payée seulement", async () => {
  const { utilisateur } = await connecterBackOffice(baseUrl, "client");
  const { appeler: agent } = await connecterBackOffice(baseUrl, "admin");
  const payee = await creerCommande(utilisateur);
  const annulee = await creerCommande(utilisateur, { statut: "annulee", payeeLe: null });

  assert.ok((await agent("GET", `/admin/commandes/${payee.numero}`)).text.includes("Imprimer la facture"));
  assert.ok(!(await agent("GET", `/admin/commandes/${annulee.numero}`)).text.includes("Imprimer la facture"));
});

test("US20 commande inexistante : page 404", async () => {
  const { appeler: agent } = await connecterBackOffice(baseUrl, "admin");
  const reponse = await agent("GET", "/admin/commandes/CMD-20990101-9999/facture");
  assert.strictEqual(reponse.status, 404);
});
