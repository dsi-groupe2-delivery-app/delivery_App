// Règles métier des produits.
const fs = require("fs");
const mongoose = require("mongoose");
const path = require("path");
const repo = require("../repositories/produitRepository");
const { UPLOADS_DIR } = require("../config/upload");
const { tndVersMillimes, millimesVersTnd } = require("../utils/prix");

const MAX_SUPPLEMENTS = 20;

// US21 : met en forme les lignes « suppléments » reçues du formulaire.
// Les champs répétés (supId, supNom, supPrix, supDispo) arrivent en tableau (ou en simple texte s'il n'y a qu'une ligne).
function lignesSupplements(body = {}) {
  const liste = (valeur) => (valeur === undefined ? [] : [].concat(valeur)).map((v) => String(v ?? ""));
  const ids = liste(body.supId);
  const noms = liste(body.supNom);
  const prix = liste(body.supPrix);
  const dispos = liste(body.supDispo);
  const lignes = [];
  for (let i = 0; i < noms.length; i++) {
    lignes.push({
      id: (ids[i] || "").trim(),
      nom: noms[i].trim(),
      prix: (prix[i] || "").trim(),
      disponible: dispos[i] === "non" ? "non" : "oui",
    });
  }
  // Une ligne entièrement vide est ignorée (bouton cliqué par erreur).
  return lignes.filter((l) => l.nom || l.prix);
}

// Vérifie le formulaire produit 
async function validerProduit(body = {}, erreurUpload) {
  const erreurs = {};

  if (erreurUpload) {
    erreurs.image =
      erreurUpload.code === "LIMIT_FILE_SIZE"
        ? "Image trop lourde : 2 Mo maximum"
        : erreurUpload.message;
  }

  const nom = String(body.nom || "").trim();
  if (!nom) erreurs.nom = "Le nom est obligatoire";

  const prixMillimes = tndVersMillimes(body.prix);
  if (prixMillimes === null || prixMillimes < 1) {
    erreurs.prix = "Le prix doit être supérieur à 0 (3 décimales maximum, ex. 12.500)";
  }

  if (!(await repo.categorieExiste(body.categorie))) {
    erreurs.categorie = "Choisissez une catégorie existante";
  }

  // US21 : suppléments facultatifs (nom obligatoire, prix >= 0, nom unique dans le produit).
  const lignes = lignesSupplements(body);
  const erreursSup = {};
  const supplements = [];
  const dejaVus = new Set();
  if (lignes.length > MAX_SUPPLEMENTS) {
    erreurs.supplementsGlobal = `Maximum ${MAX_SUPPLEMENTS} suppléments par produit`;
  }
  lignes.forEach((l, i) => {
    const prixSup = tndVersMillimes(l.prix);
    if (!l.nom) erreursSup[i] = "Le nom du supplément est obligatoire";
    else if (l.nom.length > 60) erreursSup[i] = "Le nom du supplément est trop long (60 caractères maximum)";
    else if (dejaVus.has(l.nom.toLowerCase())) erreursSup[i] = `Le supplément « ${l.nom} » est en double`;
    else if (prixSup === null) erreursSup[i] = "Prix invalide (0 ou plus, 3 décimales maximum, ex. 1.500)";
    else {
      dejaVus.add(l.nom.toLowerCase());
      const sup = { nom: l.nom, prixMillimes: prixSup, disponible: l.disponible !== "non" };
      // On garde l'identifiant d'un supplément existant : les paniers y font référence.
      if (l.id && mongoose.isValidObjectId(l.id)) sup._id = l.id;
      supplements.push(sup);
    }
  });
  if (Object.keys(erreursSup).length) erreurs.supplements = erreursSup;

  const donnees = {
    nom,
    description: String(body.description || "").trim(),
    prixMillimes,
    categorie: body.categorie,
    disponible: body.disponible === "on",
    // Le formulaire envoie supForm=1 : sans ce signal, les suppléments existants restent intacts.
    supplements: body.supForm === "1" ? supplements : undefined,
  };
  return { erreurs, donnees, lignes };
}

// Supprime une image du dossier uploads.
async function supprimerImage(nomFichier) {
  if (!nomFichier) return;
  try {
    await fs.promises.unlink(path.join(UPLOADS_DIR, path.basename(nomFichier)));
  } catch (err) {
    if (err.code !== "ENOENT") console.error("Suppression de l'image impossible :", err);
  }
}

// Liste des produits, filtrable par catégorie (T4).
async function listerProduits(categorieId) {
  const categories = await repo.listerCategories();
  const filtre = categories.some((c) => String(c._id) === categorieId) ? categorieId : "";
  const produits = await repo.lister(filtre ? { categorie: filtre } : {});

  const nomsCategories = new Map(categories.map((c) => [String(c._id), c.nom]));
  return {
    categories,
    filtre,
    produits: produits.map((p) => ({
      _id: p._id,
      nom: p.nom,
      image: p.image,
      prixMillimes: p.prixMillimes,
      disponible: p.disponible,
      nomCategorie: nomsCategories.get(String(p.categorie)) || "—",
    })),
  };
}
// Valeurs actuelles d'un produit pour pré-remplir le formulaire

async function valeursProduit(id) {
  const produit = await repo.trouverParId(id);
  if (!produit) return null;
  return {
    produit: { _id: produit._id, image: produit.image },
    valeurs: {
      supplements: (produit.supplements || []).map((sup) => ({
        id: String(sup._id),
        nom: sup.nom,
        prix: millimesVersTnd(sup.prixMillimes),
        disponible: sup.disponible === false ? "non" : "oui",
      })),
      nom: produit.nom,
      description: produit.description,
      prix: millimesVersTnd(produit.prixMillimes),
      categorie: String(produit.categorie),
      disponible: produit.disponible ? "on" : "",
    },
  };
}
// Enregistre la modification. Si une nouvelle image est envoyée, l'ancienne est supprimée (T5).
async function modifierProduit(id, donnees, nouvelleImage) {
  const champs = {
    nom: donnees.nom,
    description: donnees.description,
    prixMillimes: donnees.prixMillimes,
    categorie: donnees.categorie,
    disponible: donnees.disponible,
  };
  if (donnees.supplements) champs.supplements = donnees.supplements;
  // Sans nouvelle image, on ne touche pas au champ image : l'image actuelle est gardée.
  if (nouvelleImage) champs.image = nouvelleImage;

  const ancien = await repo.modifier(id, champs); // renvoie le produit AVANT la modification
  if (ancien && nouvelleImage) await supprimerImage(ancien.image);
  return ancien;
}

module.exports = {
  lignesSupplements,
  validerProduit,
  supprimerImage,
  listerProduits,
  valeursProduit,
  modifierProduit,
};