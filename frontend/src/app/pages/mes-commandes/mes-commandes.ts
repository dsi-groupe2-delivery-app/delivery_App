import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ResumeCommande } from '../../core/commande.models';
import { CommandeService } from '../../core/commande.service';
import { messageErreur } from '../../core/erreurs';
import { SuiviCommande } from '../../shared/suivi-commande';
import { Tnd } from '../../shared/tnd';

/** US22 : le client suit l'état de ses commandes en cours. US28 : onglet « Historique » (commandes livrées). */
@Component({
  selector: 'app-mes-commandes',
  imports: [DatePipe, RouterLink, SuiviCommande, Tnd],
  templateUrl: './mes-commandes.html',
  styleUrl: './mes-commandes.css',
})
export class MesCommandes implements OnInit {
  private readonly service = inject(CommandeService);

  protected readonly commandes = signal<ResumeCommande[]>([]);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal('');
  /** En cours : toutes sauf les livrées, qui iront dans l'historique (US28). */
  protected readonly enCours = computed(() => this.commandes().filter((c) => c.statut !== 'livree'));
  protected readonly historique = computed(() => this.commandes().filter((c) => c.statut === 'livree'));
  protected readonly onglet = signal<'en-cours' | 'historique'>('en-cours');

  ngOnInit() {
    void this.charger();
  }

  /** Charge (ou recharge avec « Actualiser ») les commandes avec leur dernier statut. */
  protected async charger() {
    this.erreur.set('');
    this.chargement.set(true);
    try {
      this.commandes.set(await this.service.mesCommandes());
    } catch (err) {
      this.erreur.set(messageErreur(err));
    } finally {
      this.chargement.set(false);
    }
  }
}
