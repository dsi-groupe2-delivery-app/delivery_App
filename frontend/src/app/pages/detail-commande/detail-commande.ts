import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Commande } from '../../core/commande.models';
import { CommandeService } from '../../core/commande.service';
import { messageErreur } from '../../core/erreurs';
import { SuiviCommande } from '../../shared/suivi-commande';
import { Tnd } from '../../shared/tnd';

/** US22 : détail d'une commande du client (articles, adresse, suivi). Réutilisable par l'historique (US28). */
@Component({
  selector: 'app-detail-commande',
  imports: [DatePipe, RouterLink, SuiviCommande, Tnd],
  templateUrl: './detail-commande.html',
  styleUrls: ['../../shared/commande.css', './detail-commande.css'],
})
export class DetailCommande implements OnInit {
  /** Numéro de la commande, lu dans l'URL /mes-commandes/:numero. */
  readonly numero = input.required<string>();
  private readonly service = inject(CommandeService);

  protected readonly commande = signal<Commande | null>(null);
  protected readonly erreur = signal('');

  async ngOnInit() {
    try {
      this.commande.set(await this.service.lire(this.numero()));
    } catch (err) {
      this.erreur.set(messageErreur(err));
    }
  }
}
