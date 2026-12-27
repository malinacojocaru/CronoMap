import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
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
  monumenteDetalii?: Array<{ id: number; nume: string; lon: number; lat: number }>;
  distanta_km: number;
  durata_min: number;
  created_at?: Timestamp | null;
}

@Injectable({ providedIn: 'root' })
export class TraseeService {
  private firestore = inject(Firestore);

  async salveaza(traseu: Omit<Traseu, 'id' | 'created_at'>): Promise<string> {
    const ref = await addDoc(collection(this.firestore, 'trasee'), {
      ...traseu,
      created_at: serverTimestamp(),
    });
    return ref.id;
  }

  async traseeleMele(userId: string): Promise<Traseu[]> {
    const q = query(collection(this.firestore, 'trasee'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Traseu, 'id'>) }))
      .sort((a, b) => (b.created_at?.toMillis() ?? 0) - (a.created_at?.toMillis() ?? 0));
  }

  async sterge(traseuId: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'trasee', traseuId));
  }
}
