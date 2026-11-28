// US26 : API de l'espace livreur. req.user vient de requireAuth.
const service = require("../services/livraisonService");
const { gerer } = require("../utils/erreurs");

exports.mesLivraisons = gerer(async (req, res) => {
  res.json(await service.mesLivraisons(req.user._id));
});
