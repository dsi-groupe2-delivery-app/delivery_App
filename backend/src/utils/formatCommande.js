// Mise en forme des commandes, commune au Back-Office (US16, US17, US19) et à l'espace livreur (US26).

// "26/11/2026 19:30" dans le fuseau de Tunis.
const formaterDate = (date) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Tunis" }).format(date);

const nomClient = (client) => (client ? `${client.prenom} ${client.nom}` : "Client supprimé");

const adresseEnUneLigne = (a) => [a.rue, a.complement, `${a.codePostal} ${a.ville}`].filter(Boolean).join(", ");

module.exports = { formaterDate, nomClient, adresseEnUneLigne };
