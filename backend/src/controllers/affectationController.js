// US19 : pages EJS de l'affectation des commandes. Les règles sont dans services/affectationService.js.
const service = require("../services/affectationService");
const { erreurAffectation } = require("../validators/affectation");
const { millimesVersTnd } = require("../utils/prix");
const { ErreurMetier } = require("../utils/erreurs");

const LISTE = "/admin/commandes/a-affecter";

// Message gardé en session pour la page suivante (affiché une seule fois).
function lireSession(req, cle) {
  const valeur = req.session[cle];
  delete req.session[cle];
  return valeur;
}

function commandeIntrouvable(res) {
  res.status(404).render("404", {
    titre: "Commande introuvable",
    texte: "Cette commande n'existe pas.",
    lienRetour: LISTE,
  });
}

// 404 : page introuvable. 409 (mauvais statut) : retour à la liste avec le message d'erreur.
function refus(req, res, err) {
  if (!(err instanceof ErreurMetier)) throw err;
  if (err.status === 404) return commandeIntrouvable(res);
  req.session.erreur = err.message;
  return res.redirect(LISTE);
}

// Affiche le formulaire d'affectation (avec une erreur éventuelle et le livreur déjà choisi).
async function afficherFormulaire(req, res, erreur = null, choisi = "") {
  try {
    const { commande, livreurs } = await service.formulaireAffectation(req.params.numero);
    res.status(erreur ? 400 : 200).render("commande-affecter", { commande, livreurs, erreur, choisi, millimesVersTnd });
  } catch (err) {
    return refus(req, res, err);
  }
}

// GET /admin/commandes/a-affecter
exports.liste = async (req, res) => {
  const { enPreparation, pretes } = await service.listerAAffecter();
  res.render("commandes-a-affecter", {
    enPreparation,
    pretes,
    message: lireSession(req, "message"),
    erreur: lireSession(req, "erreur"),
    millimesVersTnd,
  });
};

// POST /admin/commandes/:numero/prete
exports.marquerPrete = async (req, res) => {
  try {
    const commande = await service.marquerPrete(req.params.numero);
    req.session.message = `Commande ${commande.numero} prête : vous pouvez l'affecter à un livreur`;
    return res.redirect(LISTE);
  } catch (err) {
    return refus(req, res, err);
  }
};

// GET /admin/commandes/:numero/affecter
exports.formulaire = (req, res) => afficherFormulaire(req, res);

// POST /admin/commandes/:numero/affecter
exports.affecter = async (req, res) => {
  const livreurId = String(req.body.livreurId || "");
  const erreur = erreurAffectation(req);
  if (erreur) return afficherFormulaire(req, res, erreur, livreurId);

  try {
    const { numero, livreur } = await service.affecter(req.params.numero, livreurId);
    req.session.message = `Commande ${numero} affectée à ${livreur} : elle passe « En livraison »`;
    return res.redirect(LISTE);
  } catch (err) {
    // Livreur inconnu ou inactif : on réaffiche le formulaire avec le message.
    if (err instanceof ErreurMetier && err.status === 400) return afficherFormulaire(req, res, err.message, livreurId);
    return refus(req, res, err);
  }
};
