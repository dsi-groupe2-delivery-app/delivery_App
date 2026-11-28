import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { MesLivraisons } from './livreur.models';

const API = `${environment.apiUrl}/api/livreur`;

/** US26 : commandes affectées au livreur connecté. */
@Injectable({ providedIn: 'root' })
export class LivreurService {
  private readonly http = inject(HttpClient);

  mesLivraisons(): Promise<MesLivraisons> {
    return firstValueFrom(this.http.get<MesLivraisons>(`${API}/commandes`));
  }
}
