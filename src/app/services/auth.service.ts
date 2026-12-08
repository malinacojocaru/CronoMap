import { Injectable, inject, signal } from '@angular/core';
import {
  Auth,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from '@angular/fire/auth';
import { Firestore, doc, getDoc, setDoc, serverTimestamp } from '@angular/fire/firestore';

export type Rol = 'utilizator' | 'admin';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);

  /** utilizatorul logat (null daca e vizitator) */
  user = signal<User | null>(null);
  /** rolul citit din colectia users */
  rol = signal<Rol | null>(null);
  /** devine true dupa ce Firebase a verificat sesiunea */
  ready = signal(false);

  constructor() {
    onAuthStateChanged(this.auth, async (user) => {
      this.user.set(user);
      this.rol.set(user ? await this.citesteRol(user.uid) : null);
      this.ready.set(true);
    });
  }

  async register(nume: string, email: string, parola: string): Promise<void> {
    const cred = await createUserWithEmailAndPassword(this.auth, email, parola);
    await setDoc(doc(this.firestore, 'users', cred.user.uid), {
      nume,
      email,
      rol: 'utilizator',
      created_at: serverTimestamp(),
    });
    this.rol.set('utilizator');
  }

  async login(email: string, parola: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email, parola);
  }

  logout(): Promise<void> {
    return signOut(this.auth);
  }

  /** asteapta pana se verifica sesiunea (folosit de guard-uri) */
  async waitReady(): Promise<void> {
    while (!this.ready()) {
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  private async citesteRol(uid: string): Promise<Rol> {
    const snap = await getDoc(doc(this.firestore, 'users', uid));
    return (snap.data()?.['rol'] as Rol) ?? 'utilizator';
  }
}
