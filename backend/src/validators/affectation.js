// US19 : contrôle du formulaire d'affectation (express-validator).
const { body, validationResult } = require("express-validator");

const affectationRules = [body("livreurId").isMongoId().withMessage("Choisissez un livreur")];

// Premier message d'erreur du formulaire, ou null si tout est valide.
function erreurAffectation(req) {
  const erreurs = validationResult(req).array();
  return erreurs.length ? erreurs[0].msg : null;
}

module.exports = { affectationRules, erreurAffectation };
