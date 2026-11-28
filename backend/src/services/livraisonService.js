// US26 : le livreur consulte les commandes qui lui sont affectées.
const repo = require("../repositories/livraisonRepository");
const { formaterDate, nomClient, adresseEnUneLigne } = require("../utils/formatCommande");

const enTnd = (millimes) => millimes / 1000;

// Commande à livrer : tout ce qu'il faut pour la livraison (jamais l'e-mail du client).
function vueALivrer(commande) {
  return {
    numero: commande.numero,
    affecteeLe: commande.affecteeLe ? formaterDate(commande.affecteeLe) : null,
    client: nomClient(commande.client),
    telephone: commande.adresse.telephone,
    adresse: adresseEnUneLigne(commande.adresse),
    instructions: commande.adresse.instructions || "",
    total: enTnd(commande.totalMillimes),
    lignes: commande.lignes.map((ligne) => ({
      nom: ligne.nom,
      quantite: ligne.quantite,
      choix: (ligne.choix || []).map((groupe) => `${groupe.libelle} : ${groupe.options.join(", ")}`),
    })),
  };
}

// Commande livrée : le téléphone et les instructions ne servent plus (minimisation des données).
function vueLivree(commande) {
  return {
    numero: commande.numero,
    client: nomClient(commande.client),
    adresse: adresseEnUneLigne(commande.adresse),
    total: enTnd(commande.totalMillimes),
  };
}

// GET /api/livreur/commandes : groupées par avancement, les plus récentes d'abord.
async function mesLivraisons(livreurId) {
  const [aLivrer, livrees] = await Promise.all([repo.aLivrer(livreurId), repo.livrees(livreurId)]);
  return { aLivrer: aLivrer.map(vueALivrer), livrees: livrees.map(vueLivree) };
}

module.exports = { mesLivraisons };
