// US16 / US17 / US23 : commandes payées, validation et suivi. Monté sur /admin/commandes dans routes/admin.js,
// donc déjà protégé par requireAuth + requireRole("admin") (US03) :
// visiteur -> redirigé vers /admin/connexion ; client ou livreur -> 403.
const express = require("express");
const ctrl = require("../controllers/commandeAgentController");

const router = express.Router();

router.get("/", ctrl.liste);
router.get("/suivi", ctrl.suivi); // US23
router.get("/:numero", ctrl.detail);
router.get("/:numero/facture", ctrl.facture);
router.post("/:numero/validation", ctrl.valider); // US17

module.exports = router;
