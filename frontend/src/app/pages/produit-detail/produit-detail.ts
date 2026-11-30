import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { CartService } from '../../core/cart.service';
import { CatalogueService } from '../../core/catalogue.service';
import { ProduitDetail, Supplement } from '../../core/catalogue.models';
import { messageErreur } from '../../core/erreurs';
import { Tnd } from '../../shared/tnd';
import { FormsModule } from '@angular/forms';

/** US21 : choisir des suppléments pour un produit puis l'ajouter au panier. */
@Component({
  selector: 'app-produit-detail',
  imports: [RouterLink, Tnd, FormsModule],
  templateUrl: './produit-detail.html',
  styleUrl: './produit-detail.css',
})
export class ProduitDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogue = inject(CatalogueService);
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);

  protected readonly produit = signal<ProduitDetail | null>(null);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal('');
  protected readonly message = signal('');
  protected readonly erreurAjout = signal('');
  protected readonly enCours = signal(false);

  /** Identifiants des suppléments cochés. */
  protected readonly selection = signal<Set<string>>(new Set());
  protected quantite = 1;

  protected readonly total = computed(() => {
    const p = this.produit();
    if (!p) return 0;
    let t = p.prix;
    for (const s of p.supplements) {
      if (this.selection().has(s._id)) t += s.prix;
    }
    return t * this.quantite;
  });

  protected readonly peutCommander = computed(() => {
    const user = this.auth.user();
    return !user || user.role === 'client';
  });

  ngOnInit() {
    void this.charger();
  }

  protected async charger() {
    this.chargement.set(true);
    this.erreur.set('');
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.erreur.set('Produit introuvable');
      this.chargement.set(false);
      return;
    }
    try {
      const p = await this.catalogue.produit(id);
      this.produit.set(p);
      this.selection.set(new Set());
    } catch (err) {
      this.erreur.set(messageErreur(err));
    } finally {
      this.chargement.set(false);
    }
  }

  protected toggle(sup: Supplement) {
    if (!sup.disponible) return;
    const next = new Set(this.selection());
    if (next.has(sup._id)) next.delete(sup._id);
    else next.add(sup._id);
    this.selection.set(next);
  }

  protected estCoche(id: string) {
    return this.selection().has(id);
  }

  protected async ajouter() {
    this.message.set('');
    this.erreurAjout.set('');
    const p = this.produit();
    if (!p) return;

    if (!this.auth.isLoggedIn()) {
      await this.router.navigate(['/connexion'], { queryParams: { retour: this.router.url } });
      return;
    }
    if (!Number.isInteger(this.quantite) || this.quantite < 1 || this.quantite > 20) {
      this.erreurAjout.set('La quantité doit être un entier de 1 à 20.');
      return;
    }

    this.enCours.set(true);
    try {
      const ids = [...this.selection()];
      await this.cart.ajouterProduit(p._id, this.quantite, ids);
      this.message.set(`« ${p.nom} » a été ajouté au panier.`);
    } catch (err) {
      this.erreurAjout.set(messageErreur(err));
    } finally {
      this.enCours.set(false);
    }
  }
}
