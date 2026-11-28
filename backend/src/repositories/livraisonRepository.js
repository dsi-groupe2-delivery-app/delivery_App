// US26 : commandes affectées à un livreur. Aucune règle métier ici.
// Tri par date : index { livreur: 1, createdAt: -1 }, ajouté avec US19.
const Commande = require("../models/Commande");

const LIVREES_AFFICHEES = 20;

const duLivreur = (livreurId, statut, limite = 0) =>
  Commande.find({ livreur: livreurId, statut })
    .sort({ createdAt: -1 })
    .limit(limite)
    .populate("client", "nom prenom")
    .lean();

// Toutes les commandes à livrer.
const aLivrer = (livreurId) => duLivreur(livreurId, "en_livraison");

// Les dernières commandes livrées seulement : la liste ne grandit pas sans fin.
const livrees = (livreurId) => duLivreur(livreurId, "livree", LIVREES_AFFICHEES);

module.exports = { aLivrer, livrees };
