import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from '@angular/fire/firestore';

export interface Traseu {
  id?: string;
  userId: string;
  nume: string;
  monumente: number[];
  distanta_km: number;
  durata_min: number;
}

@Injectable({ providedIn: 'root' })
export class TraseeService {
  private firestore = inject(Firestore);

  async salveaza(traseu: Traseu): Promise<void> {
    await addDoc(collection(this.firestore, 'trasee'), {
      ...traseu,
      created_at: serverTimestamp(),
    });
  }

  async traseeleMele(userId: string): Promise<Traseu[]> {
    const q = query(collection(this.firestore, 'trasee'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Traseu) }));
  }
}
