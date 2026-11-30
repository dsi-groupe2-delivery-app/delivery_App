// US16 : l'agent consulte les commandes payées et leur détail.
// US17 : l'agent valide une commande payée pour lancer sa préparation.
// Ce service prépare les données affichées par les pages EJS (montants en millimes, dates lisibles).
const crypto = require("crypto");
const QRCode = require("qrcode");
const repo = require("../repositories/commandeAgentRepository");
const commandeRepo = require("../repositories/commandeRepository");
const { LIBELLES_STATUT } = require("../models/Commande");
const { ErreurMetier } = require("../utils/erreurs");
const { formaterDate, nomClient, adresseEnUneLigne } = require("../utils/formatCommande");

// Tris proposés : valeur de ?tri= -> sens du tri sur la date.
const TRIS = { recent: -1, ancien: 1 };

// Liste des commandes payées. Un tri inconnu est remplacé par « plus récentes d'abord ».
async function listerPayees(tri) {
  const triChoisi = Object.hasOwn(TRIS, tri) ? tri : "recent";
  const commandes = await repo.payees(TRIS[triChoisi]);
  return {
    tri: triChoisi,
    commandes: commandes.map((c) => ({
      numero: c.numero,
      date: formaterDate(c.createdAt),
      client: nomClient(c.client),
      adresse: adresseEnUneLigne(c.adresse),
      totalMillimes: c.totalMillimes,
    })),
  };
}

// Détail d'une commande, ou null si elle n'existe pas.
async function detailCommande(numero) {
  const c = await repo.parNumero(numero);
  if (!c) return null;
  return {
    numero: c.numero,
    statut: c.statut,
    libelleStatut: LIBELLES_STATUT[c.statut] || c.statut,
    date: formaterDate(c.createdAt),
    payeeLe: c.payeeLe ? formaterDate(c.payeeLe) : null,
    codeQr: c.codeQr || null,
    factureLe: c.factureLe ? formaterDate(c.factureLe) : null,
    client: {
      nom: nomClient(c.client),
      email: c.client ? c.client.email : "",
      telephone: c.client ? c.client.telephone : "",
    },
    adresse: { ...c.adresse, uneLigne: adresseEnUneLigne(c.adresse) },
    // Le prix d'une ligne de menu comprend déjà les suppléments des options choisies.
    // US21 : les suppléments produit sont aussi affichés.
    lignes: c.lignes.map((l) => ({
      type: l.type,
      nom: l.nom,
      quantite: l.quantite,
      prixUnitaireMillimes: l.prixUnitaireMillimes,
      totalMillimes: l.totalMillimes,
      choix: (l.choix || []).map((g) => ({ libelle: g.libelle, options: g.options })),
      supplements: (l.supplements || []).map((s) => ({
        nom: s.nom,
        prixMillimes: s.prixMillimes || 0,
      })),
    })),
    totalMillimes: c.totalMillimes,
  };
}

// ---------- US17 : valider une commande payée ----------

// Statuts atteints après la validation : la commande a déjà été validée.
const DEJA_VALIDEES = ["en_preparation", "prete", "en_livraison", "livree"];

function refus(statut) {
  const libelle = LIBELLES_STATUT[statut] || statut;
  if (DEJA_VALIDEES.includes(statut)) {
    return new ErreurMetier(409, `Cette commande a déjà été validée (statut actuel : ${libelle})`);
  }
  return new ErreurMetier(409, `Seules les commandes payées peuvent être validées (statut actuel : ${libelle})`);
}

// « Payée » -> « En préparation ». Renvoie la commande mise à jour.
// Erreurs : 404 (numéro inconnu), 409 (pas payée, ou déjà validée).
async function validerCommande(numero) {
  const commande = await repo.parNumero(numero);
  if (!commande) throw new ErreurMetier(404, "Commande introuvable");
  if (commande.statut !== "payee") throw refus(commande.statut);

  // Changement atomique : seulement si la commande est encore « Payée ».
  // Deux agents qui cliquent en même temps : un seul passe, l'autre reçoit le message « déjà validée ».
  // Le changement est aussi ajouté à l'historique de la commande (date et statut).
  const validee = await commandeRepo.changerStatutSi(commande._id, "payee", "en_preparation");
  if (!validee) {
    const actuelle = await repo.parNumero(numero);
    throw refus(actuelle ? actuelle.statut : commande.statut);
  }
  return validee;
}

const RESTAURANT = { nom: "Food Corner", adresse: "Tunis, Tunisie" };
const NON_FACTURABLES = ["en_attente_paiement", "annulee"];

function lienScan(codeQr) {
  const front = (process.env.FRONT_URL || "http://localhost:4200").replace(/\/+$/, "");
  return `${front}/scan/${codeQr}`;
}

async function factureCommande(numero) {
  const c = await repo.parNumero(numero);
  if (!c) throw new ErreurMetier(404, "Commande introuvable");
  if (NON_FACTURABLES.includes(c.statut)) {
    const libelle = LIBELLES_STATUT[c.statut] || c.statut;
    throw new ErreurMetier(409, `La facture n'est disponible que pour une commande payée (statut actuel : ${libelle})`);
  }
  if (!c.codeQr) await repo.ajouterCodeQr(c._id, crypto.randomUUID());

  const commande = await detailCommande(numero);
  const lien = lienScan(commande.codeQr);
  return { ...commande, restaurant: RESTAURANT, lien, qrImage: await QRCode.toDataURL(lien) };
}


// US23 : suivi des commandes (tous statuts, onglets + temps écoulé).
const STATUTS_SUIVI = ["payee", "en_preparation", "prete", "en_livraison", "livree"];

function minutesDepuis(date) {
  if (!date) return null;
  const ms = Date.now() - new Date(date).getTime();
  return Math.max(0, Math.floor(ms / 60000));
}

async function listerSuivi(statutFiltre) {
  const compteurs = await repo.compterParStatut();
  const statut = STATUTS_SUIVI.includes(statutFiltre) ? statutFiltre : "en_preparation";
  const commandes = await repo.parStatut(statut, 1); // plus anciennes d'abord (temps d'attente)
  return {
    statut,
    compteurs: {
      payee: compteurs.payee || 0,
      en_preparation: compteurs.en_preparation || 0,
      prete: compteurs.prete || 0,
      en_livraison: compteurs.en_livraison || 0,
      livree: compteurs.livree || 0,
    },
    commandes: commandes.map((c) => {
      // Dernière date d'historique pour le statut courant, sinon createdAt / payeeLe
      const hist = (c.historique || []).filter((h) => h.statut === c.statut);
      const depuisDate = hist.length ? hist[hist.length - 1].date : (c.payeeLe || c.createdAt);
      return {
        numero: c.numero,
        client: nomClient(c.client),
        totalMillimes: c.totalMillimes,
        statut: c.statut,
        libelleStatut: LIBELLES_STATUT[c.statut] || c.statut,
        depuisMinutes: minutesDepuis(depuisDate),
      };
    }),
  };
}

module.exports = { listerPayees, listerSuivi, detailCommande, validerCommande, factureCommande, NON_FACTURABLES };