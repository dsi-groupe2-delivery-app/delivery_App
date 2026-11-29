import { Component, computed, input } from '@angular/core';
import { StatutCommande } from '../core/commande.models';

/** Étapes montrées au client, dans l'ordre. */
const ETAPES: { statut: StatutCommande; libelle: string }[] = [
  { statut: 'payee', libelle: 'Payée' },
  { statut: 'en_preparation', libelle: 'En préparation' },
  { statut: 'prete', libelle: 'Prête' },
  { statut: 'en_livraison', libelle: 'En livraison' },
  { statut: 'livree', libelle: 'Livrée' },
];

/** US22 : frise de suivi d'une commande ; les étapes atteintes sont cochées. */
@Component({
  selector: 'app-suivi-commande',
  templateUrl: './suivi-commande.html',
  styleUrl: './suivi-commande.css',
})
export class SuiviCommande {
  readonly statut = input.required<StatutCommande>();
  protected readonly etapes = ETAPES;
  /** Rang de l'étape actuelle dans la frise. */
  protected readonly rang = computed(() => ETAPES.findIndex((e) => e.statut === this.statut()));
}
