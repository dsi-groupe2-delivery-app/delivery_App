import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Commande } from '../../core/commande.models';
import { CommandeService } from '../../core/commande.service';
import { messageErreur } from '../../core/erreurs';

@Component({
  selector: 'app-scan',
  imports: [RouterLink],
  templateUrl: './scan.html',
  styleUrls: ['../../shared/commande.css', './scan.css'],
})
export class Scan implements OnInit {
  readonly code = input('');

  private readonly service = inject(CommandeService);

  protected readonly saisie = signal('');
  protected readonly envoi = signal(false);
  protected readonly erreur = signal('');
  protected readonly commande = signal<Commande | null>(null);

  ngOnInit() {
    this.saisie.set(this.code());
  }

  protected async confirmer() {
    const code = this.saisie().trim();
    if (!code) {
      this.erreur.set('Saisissez le code du QR code de votre facture.');
      return;
    }
    this.erreur.set('');
    this.envoi.set(true);
    try {
      this.commande.set(await this.service.confirmerLivraison(code));
    } catch (err) {
      this.erreur.set(messageErreur(err));
    } finally {
      this.envoi.set(false);
    }
  }
}
