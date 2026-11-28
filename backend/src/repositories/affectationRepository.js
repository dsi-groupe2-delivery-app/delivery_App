// US19 : accès aux données pour l'affectation des commandes. Aucune règle métier ici.
const Commande = require("../models/Commande");
const User = require("../models/User");

// Commandes dans ces statuts, les plus anciennes d'abord (index { statut: 1, createdAt: 1 } déjà présent).
const parStatuts = (statuts) =>
  Commande.find({ statut: { $in: statuts } }).sort({ createdAt: 1 }).populate("client", "nom prenom").lean();

// Livreurs acceptés et actifs. Pas de .sort() : tri en mémoire, sans index sur User (comme US24).
const livreursActifs = () => User.find({ role: "livreur", actif: true }).lean();

// Un livreur actif précis, ou null.
const livreurActif = (id) => User.findOne({ _id: id, role: "livreur", actif: true }).lean();

// Commandes « En livraison » de ces livreurs (seul le champ livreur est lu, pour les compter).
const enLivraison = (livreurIds) =>
  Commande.find({ statut: "en_livraison", livreur: { $in: livreurIds } }).select("livreur").lean();

module.exports = { parStatuts, livreursActifs, livreurActif, enLivraison };
