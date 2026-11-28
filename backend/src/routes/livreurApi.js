// US26 (et US05 T5) : API de l'espace livreur. Monté sur /api/livreur dans app.js.
// Visiteur : 401. Client ou agent : 403. Un livreur ne voit que ses propres commandes.
const express = require("express");
const ctrl = require("../controllers/livraisonController");
const { requireAuth, requireRole } = require("../middlewares/auth");

const router = express.Router();

router.use(requireAuth, requireRole("livreur"));

router.get("/commandes", ctrl.mesLivraisons);

module.exports = router;
