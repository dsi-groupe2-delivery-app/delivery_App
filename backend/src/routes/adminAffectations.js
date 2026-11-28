// US19 : affecter une commande prête à un livreur. Monté sur /admin/commandes dans routes/admin.js,
// AVANT les routes US16/US17 : sinon « a-affecter » serait pris pour un numéro de commande.
// Déjà protégé par requireAuth + requireRole("admin") (US03).
const express = require("express");
const ctrl = require("../controllers/affectationController");
const { affectationRules } = require("../validators/affectation");

const router = express.Router();

router.get("/a-affecter", ctrl.liste);
router.post("/:numero/prete", ctrl.marquerPrete);
router.get("/:numero/affecter", ctrl.formulaire);
router.post("/:numero/affecter", affectationRules, ctrl.affecter);

module.exports = router;
