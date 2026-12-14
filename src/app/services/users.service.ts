import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from '@angular/fire/firestore';
import { Rol, UserProfile, normalizeRol } from './auth.service';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private firestore = inject(Firestore);

  async totiUtilizatorii(): Promise<UserProfile[]> {
    const snap = await getDocs(collection(this.firestore, 'users'));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          nume: (data['nume'] as string) || '(fără nume)',
          email: (data['email'] as string) || '',
          rol: normalizeRol(data['rol']),
          created_at: (data['created_at'] as Timestamp | undefined) ?? null,
        };
      })
      .sort((a, b) => a.nume.localeCompare(b.nume, 'ro'));
  }

  async citesteUtilizatori(uids: string[]): Promise<UserProfile[]> {
    const uniqueIds = Array.from(new Set(uids.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return [];
    }

    const profiles = await Promise.all(
      uniqueIds.map(async (uid): Promise<UserProfile> => {
        try {
          const snap = await getDoc(doc(this.firestore, 'users', uid));
          if (!snap.exists()) {
            return { id: uid, nume: 'Utilizator necunoscut', email: uid, rol: 'vizitator' };
          }
          const data = snap.data();
          return {
            id: snap.id,
            nume: (data['nume'] as string) || '(fără nume)',
            email: (data['email'] as string) || '',
            rol: normalizeRol(data['rol']),
            created_at: (data['created_at'] as Timestamp | undefined) ?? null,
          };
        } catch {
          return { id: uid, nume: 'Utilizator', email: uid, rol: 'vizitator' };
        }
      }),
    );

    return profiles.sort((a, b) => a.nume.localeCompare(b.nume, 'ro'));
  }

  async schimbaRol(uid: string, rol: Rol): Promise<void> {
    await updateDoc(doc(this.firestore, 'users', uid), { rol });
  }
}
