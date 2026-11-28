import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { messageErreur } from '../../core/erreurs';
import { MesLivraisons } from '../../core/livreur.models';
import { LivreurService } from '../../core/livreur.service';
import { Tnd } from '../../shared/tnd';

/** US26 (et US05) : espace du livreur, avec les commandes qui lui sont affectées. */
@Component({
  selector: 'app-espace-livreur',
  imports: [Tnd],
  templateUrl: './livreur.html',
  styleUrl: './livreur.css',
})
export class EspaceLivreur implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(LivreurService);

  protected readonly livraisons = signal<MesLivraisons>({ aLivrer: [], livrees: [] });
  protected readonly chargement = signal(true);
  protected readonly erreur = signal('');
  /** Numéro de la commande dont le détail est ouvert (une seule à la fois). */
  protected readonly detailOuvert = signal('');

  ngOnInit() {
    void this.charger();
  }

  /** Charge (ou recharge avec « Actualiser ») les livraisons avec leur dernier statut. */
  protected async charger() {
    this.erreur.set('');
    this.chargement.set(true);
    try {
      this.livraisons.set(await this.service.mesLivraisons());
    } catch (err) {
      this.erreur.set(messageErreur(err));
    } finally {
      this.chargement.set(false);
    }
  }

  /** Ouvre le détail d'une commande, ou le ferme s'il est déjà ouvert. */
  protected basculerDetail(numero: string) {
    this.detailOuvert.set(this.detailOuvert() === numero ? '' : numero);
  }
}
