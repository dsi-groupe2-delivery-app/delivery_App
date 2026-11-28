import { TestBed } from '@angular/core/testing';
import { SuiviCommande } from './suivi-commande';

describe('SuiviCommande', () => {
  it('coche les étapes jusqu’au statut actuel', () => {
    const fixture = TestBed.createComponent(SuiviCommande);
    fixture.componentRef.setInput('statut', 'prete');
    fixture.detectChanges();

    const etapes: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('li'));
    expect(etapes.map((li) => li.classList.contains('faite'))).toEqual([true, true, true, false, false]);
    expect(fixture.nativeElement.querySelector('.actuelle').textContent).toContain('Prête');
  });
});
