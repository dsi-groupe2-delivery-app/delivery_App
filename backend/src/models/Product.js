const mongoose = require("mongoose");

// US06 T2 : un produit de la carte, rangé dans une catégorie.
// US21 : chaque produit peut avoir des suppléments facultatifs (nom + prix).
const supplementSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    // Prix du supplément en millimes (0 autorisé).
    prixMillimes: { type: Number, required: true, min: 0 },
    disponible: { type: Boolean, default: true },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    // Prix en millimes (entier strictement positif) : 12,500 TND -> 12500.
    prixMillimes: { type: Number, required: true, min: 1 },
    // Nom du fichier image dans le dossier uploads (null = image par défaut).
    image: { type: String, default: null },
    categorie: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
    disponible: { type: Boolean, default: true },
    // US21 : suppléments facultatifs proposés avec ce produit.
    supplements: { type: [supplementSchema], default: [] },
  },
  { timestamps: true }
);

// Index du tri .sort({ nom: 1 }) : obligatoire sur Cosmos DB (production).
// Règle de l'équipe : chaque nouveau .sort() doit avoir son index dans le modèle.
productSchema.index({ nom: 1 });
// US10 : produits d'une catégorie triés par nom (.sort({ categorie: 1, nom: 1 })).
productSchema.index({ categorie: 1, nom: 1 });
module.exports = mongoose.model("Product", productSchema);
