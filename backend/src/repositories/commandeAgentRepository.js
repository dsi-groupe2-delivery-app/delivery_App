// US16 / US17 / US23 : accès aux commandes pour le Back-Office de l'agent. Aucune règle métier ici.
const Commande = require("../models/Commande");

const payees = (ordre) =>
  Commande.find({ statut: "payee" }).sort({ createdAt: ordre }).populate("client", "nom prenom").lean();

// US23 : liste des commandes par statut (ou toutes si statut absent), triées par date de création.
// Index { statut: 1, createdAt: 1 } déjà déclaré dans le modèle Commande.
const parStatut = (statut, ordre = 1) => {
  const filtre = statut ? { statut } : {};
  return Commande.find(filtre)
    .sort({ createdAt: ordre })
    .populate("client", "nom prenom")
    .lean();
};

// Compteurs par statut pour les onglets (US23).
const compterParStatut = async () => {
  const rows = await Commande.aggregate([
    { $group: { _id: "$statut", n: { $sum: 1 } } },
  ]);
  const map = {};
  for (const r of rows) map[r._id] = r.n;
  return map;
};

// Une commande avec les coordonnées de son client (null si le numéro n'existe pas).
const parNumero = (numero) =>
  Commande.findOne({ numero: String(numero) }).populate("client", "nom prenom email telephone").lean();

const ajouterCodeQr = (id, codeQr) =>
  Commande.updateOne({ _id: id, codeQr: null }, { $set: { codeQr, factureLe: new Date() } });

module.exports = { payees, parStatut, compterParStatut, parNumero, ajouterCodeQr };
