import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { LivreurService } from './livreur.service';

describe('LivreurService', () => {
  it('lit les commandes du livreur connecté', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(LivreurService);
    const http = TestBed.inject(HttpTestingController);

    const reponse = service.mesLivraisons();
    const requete = http.expectOne(`${environment.apiUrl}/api/livreur/commandes`);
    expect(requete.request.method).toBe('GET');
    requete.flush({ aLivrer: [], livrees: [] });

    expect(await reponse).toEqual({ aLivrer: [], livrees: [] });
    http.verify();
  });
});
