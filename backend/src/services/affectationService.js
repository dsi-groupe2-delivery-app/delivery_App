// US19 : l'agent marque une commande « Prête », puis l'affecte à un livreur actif (elle passe « En livraison »).
const repo = require("../repositories/affectationRepository");
const commandeAgentRepo = require("../repositories/commandeAgentRepository");
const commandeRepo = require("../repositories/commandeRepository");
const { formaterDate, nomClient, adresseEnUneLigne } = require("../utils/formatCommande");
const { LIBELLES_STATUT } = require("../models/Commande");
const { ErreurMetier } = require("../utils/erreurs");

const libelle = (statut) => LIBELLES_STATUT[statut] || statut;
const nomLivreur = (livreur) => `${livreur.prenom} ${livreur.nom}`;

// Ce que les pages affichent d'une commande.
function vueCommande(commande) {
  return {
    numero: commande.numero,
    statut: commande.statut,
    libelleStatut: libelle(commande.statut),
    date: formaterDate(commande.createdAt),
    client: nomClient(commande.client),
    adresse: adresseEnUneLigne(commande.adresse),
    totalMillimes: commande.totalMillimes,
  };
}

// Page « Livraisons » : commandes en préparation (à marquer prêtes) et prêtes (à affecter).
async function listerAAffecter() {
  const commandes = (await repo.parStatuts(["en_preparation", "prete"])).map(vueCommande);
  return {
    enPreparation: commandes.filter((c) => c.statut === "en_preparation"),
    pretes: commandes.filter((c) => c.statut === "prete"),
  };
}

// Livreurs actifs, triés par nom (tri en mémoire), avec leur nombre de livraisons en cours
// pour aider l'agent à choisir un livreur moins chargé.
async function listerLivreurs() {
  const livreurs = await repo.livreursActifs();
  const commandes = await repo.enLivraison(livreurs.map((l) => l._id));

  const enCours = new Map();
  for (const c of commandes) {
    const id = String(c.livreur);
    enCours.set(id, (enCours.get(id) || 0) + 1);
  }

  return livreurs
    .map((l) => ({
      id: String(l._id),
      nom: nomLivreur(l),
      telephone: l.telephone,
      enCours: enCours.get(String(l._id)) || 0,
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

// Commande trouvée par son numéro, sinon 404.
async function commandeOu404(numero) {
  const commande = await commandeAgentRepo.parNumero(numero);
  if (!commande) throw new ErreurMetier(404, "Commande introuvable");
  return commande;
}

// « En préparation » -> « Prête ». 409 si la commande n'est pas en préparation.
async function marquerPrete(numero) {
  const commande = await commandeOu404(numero);
  const prete = await commandeRepo.changerStatutSi(commande._id, "en_preparation", "prete");
  if (!prete) {
    throw new ErreurMetier(409, `Seule une commande en préparation peut être marquée prête (statut : ${libelle(commande.statut)})`);
  }
  return prete;
}

// Données du formulaire d'affectation. 409 si la commande n'est pas « Prête ».
async function formulaireAffectation(numero) {
  const commande = await commandeOu404(numero);
  if (commande.statut !== "prete") {
    throw new ErreurMetier(409, `Seule une commande prête peut être affectée (statut : ${libelle(commande.statut)})`);
  }
  return { commande: vueCommande(commande), livreurs: await listerLivreurs() };
}

// Affecte la commande à un livreur actif : « Prête » -> « En livraison ».
// Changement atomique : si deux agents affectent en même temps, un seul passe (un seul livreur par commande).
async function affecter(numero, livreurId) {
  const commande = await commandeOu404(numero);
  const livreur = await repo.livreurActif(livreurId);
  if (!livreur) throw new ErreurMetier(400, "Choisissez un livreur actif");

  const affectee = await commandeRepo.changerStatutSi(commande._id, "prete", "en_livraison", {
    $set: { livreur: livreur._id, affecteeLe: new Date() },
  });
  if (!affectee) {
    // Un autre agent a été plus rapide : on relit le statut actuel pour le message.
    const actuelle = await commandeAgentRepo.parNumero(numero);
    throw new ErreurMetier(409, `Cette commande ne peut plus être affectée (statut : ${libelle(actuelle.statut)})`);
  }
  return { numero: affectee.numero, livreur: nomLivreur(livreur) };
}

module.exports = { listerAAffecter, marquerPrete, formulaireAffectation, affecter };
