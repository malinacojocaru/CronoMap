import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  Timestamp,
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from '@angular/fire/firestore';

export interface TraseuGhidat {
  id: string;
  ghid_id: string;
  ghid_nume?: string;
  nume: string;
  descriere: string;
  data_ora: Date;
  monumente: number[];
  participanti: string[];
}

export interface TraseuGhidatInput {
  nume: string;
  descriere: string;
  data_ora: Date;
  monumente: number[];
}

export function esteTraseuTrecut(tour: Pick<TraseuGhidat, 'data_ora'>, nowMs = Date.now()): boolean {
  const ts = tour.data_ora.getTime();
  return !Number.isFinite(ts) || ts <= nowMs;
}

@Injectable({ providedIn: 'root' })
export class TraseeGhidateService {
  private firestore = inject(Firestore);

  async toateTraseele(): Promise<TraseuGhidat[]> {
    const snap = await getDocs(collection(this.firestore, 'trasee_ghidate'));
    return snap.docs
      .map((d) => this.mapDoc(d.id, d.data()))
      .sort((a, b) => a.data_ora.getTime() - b.data_ora.getTime());
  }

  async traseeViitoare(): Promise<TraseuGhidat[]> {
    const all = await this.toateTraseele();
    const now = Date.now();
    return all.filter((t) => !esteTraseuTrecut(t, now));
  }

  async traseeleGhidului(ghidId: string): Promise<TraseuGhidat[]> {
    const q = query(collection(this.firestore, 'trasee_ghidate'), where('ghid_id', '==', ghidId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => this.mapDoc(d.id, d.data()))
      .sort((a, b) => a.data_ora.getTime() - b.data_ora.getTime());
  }

  async traseeleInscrise(userId: string): Promise<TraseuGhidat[]> {
    const q = query(
      collection(this.firestore, 'trasee_ghidate'),
      where('participanti', 'array-contains', userId),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => this.mapDoc(d.id, d.data()))
      .sort((a, b) => a.data_ora.getTime() - b.data_ora.getTime());
  }

  async creeaza(ghidId: string, ghidNume: string, input: TraseuGhidatInput): Promise<string> {
    if (esteTraseuTrecut({ data_ora: input.data_ora })) {
      throw new Error('Data și ora traseului trebuie să fie în viitor.');
    }
    const ref = await addDoc(collection(this.firestore, 'trasee_ghidate'), {
      ghid_id: ghidId,
      ghid_nume: ghidNume,
      nume: input.nume.trim(),
      descriere: input.descriere.trim(),
      data_ora: Timestamp.fromDate(input.data_ora),
      monumente: input.monumente,
      participanti: [],
      created_at: serverTimestamp(),
    });
    return ref.id;
  }

  async actualizeaza(id: string, input: TraseuGhidatInput): Promise<void> {
    if (esteTraseuTrecut({ data_ora: input.data_ora })) {
      throw new Error('Data și ora traseului trebuie să fie în viitor.');
    }
    await updateDoc(doc(this.firestore, 'trasee_ghidate', id), {
      nume: input.nume.trim(),
      descriere: input.descriere.trim(),
      data_ora: Timestamp.fromDate(input.data_ora),
      monumente: input.monumente,
    });
  }

  async sterge(id: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'trasee_ghidate', id));
  }

  async inscrie(traseuId: string, userId: string): Promise<void> {
    await updateDoc(doc(this.firestore, 'trasee_ghidate', traseuId), {
      participanti: arrayUnion(userId),
    });
  }

  async anuleazaInscrierea(traseuId: string, userId: string): Promise<void> {
    await updateDoc(doc(this.firestore, 'trasee_ghidate', traseuId), {
      participanti: arrayRemove(userId),
    });
  }

  private mapDoc(id: string, data: Record<string, unknown>): TraseuGhidat {
    const rawDate = data['data_ora'];
    let dataOra: Date;
    if (rawDate instanceof Timestamp) {
      dataOra = rawDate.toDate();
    } else if (rawDate instanceof Date) {
      dataOra = rawDate;
    } else if (typeof rawDate === 'string' || typeof rawDate === 'number') {
      dataOra = new Date(rawDate);
    } else {
      dataOra = new Date(0);
    }
    if (Number.isNaN(dataOra.getTime())) {
      dataOra = new Date(0);
    }

    const monumente = Array.isArray(data['monumente'])
      ? data['monumente'].map((m) => Number(m)).filter((m) => Number.isFinite(m))
      : [];

    const participanti = Array.isArray(data['participanti'])
      ? data['participanti'].filter((p): p is string => typeof p === 'string')
      : [];

    return {
      id,
      ghid_id: typeof data['ghid_id'] === 'string' ? data['ghid_id'] : '',
      ghid_nume: typeof data['ghid_nume'] === 'string' ? data['ghid_nume'] : undefined,
      nume: typeof data['nume'] === 'string' ? data['nume'] : 'Traseu ghidat',
      descriere: typeof data['descriere'] === 'string' ? data['descriere'] : '',
      data_ora: dataOra,
      monumente,
      participanti,
    };
  }
}
