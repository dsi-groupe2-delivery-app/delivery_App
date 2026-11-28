// US26 : les commandes du livreur connecté, telles que l'API les renvoie.

/** Commande à livrer : tout ce qu'il faut pour la livraison. */
export interface CommandeALivrer {
  numero: string;
  affecteeLe: string | null;
  client: string;
  /** Téléphone de contact de l'adresse de livraison. */
  telephone: string;
  adresse: string;
  instructions: string;
  /** Montant en TND, déjà payé en ligne. */
  total: number;
  lignes: { nom: string; quantite: number; choix: string[] }[];
}

/** Commande déjà livrée : seulement l'essentiel. */
export interface CommandeLivree {
  numero: string;
  client: string;
  adresse: string;
  total: number;
}

export interface MesLivraisons {
  aLivrer: CommandeALivrer[];
  /** Les 20 dernières seulement. */
  livrees: CommandeLivree[];
}
