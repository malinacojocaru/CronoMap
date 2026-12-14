import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Auth,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from '@angular/fire/auth';
import { FirebaseError } from '@angular/fire/app';
import {
  Firestore,
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from '@angular/fire/firestore';
import { MapTourOverlayService } from './map-tour-overlay.service';

export type Rol = 'vizitator' | 'ghid' | 'admin';

export interface UserProfile {
  id: string;
  nume: string;
  email: string;
  rol: Rol;
  created_at?: Timestamp | null;
}

export function normalizeRol(raw: unknown): Rol {
  if (raw === 'ghid' || raw === 'admin' || raw === 'vizitator') {
    return raw;
  }
  // Compatibilitate cu eventuale documente vechi care aveau rolul 'utilizator'
  return 'vizitator';
}

export function formatAuthError(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : (error as { code?: string })?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email sau parolă incorectă.';
    case 'auth/invalid-email':
      return 'Adresa de email nu are un format valid.';
    case 'auth/email-already-in-use':
      return 'Există deja un cont asociat acestei adrese de email.';
    case 'auth/weak-password':
      return 'Parola trebuie să aibă cel puțin 6 caractere.';
    case 'auth/too-many-requests':
      return 'Prea multe încercări eșuate. Încearcă din nou peste câteva minute.';
    case 'auth/network-request-failed':
      return 'Eroare de rețea. Verifică conexiunea la internet.';
    case 'auth/configuration-not-found':
    case 'auth/invalid-api-key':
      return 'Configurația Firebase nu este completată. Verifică environment.local.ts.';
    default:
      return 'Nu s-a putut finaliza autentificarea. Verifică datele introduse.';
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private mapOverlay = inject(MapTourOverlayService);
  private profileRequestSeq = 0;
  private lastUid: string | null | undefined = undefined;

  /** Utilizatorul autentificat în Firebase Auth (null dacă nu e logat) */
  user = signal<User | null>(null);
  /** Profilul complet citit din colecția Firestore `users` */
  profile = signal<UserProfile | null>(null);
  /** Rolul utilizatorului logat */
  rol = signal<Rol | null>(null);
  /** Devine true după verificarea inițială a sesiunii */
  ready = signal(false);

  currentUid = computed(() => this.user()?.uid ?? null);
  isLoggedIn = computed(() => this.user() !== null);
  isGhid = computed(() => this.rol() === 'ghid');
  isAdmin = computed(() => this.rol() === 'admin');

  constructor() {
    onAuthStateChanged(this.auth, async (user) => {
      const nextUid = user?.uid ?? null;
      const uidChanged = this.lastUid !== undefined && this.lastUid !== nextUid;
      this.lastUid = nextUid;

      if (uidChanged) {
        this.mapOverlay.clear();
      }

      const reqSeq = ++this.profileRequestSeq;
      this.user.set(user);

      if (user) {
        if (this.profile()?.id !== user.uid) {
          this.profile.set(null);
          this.rol.set(null);
        }
        const profil = await this.citesteProfil(user);
        if (reqSeq !== this.profileRequestSeq || this.auth.currentUser?.uid !== user.uid) {
          return;
        }
        this.profile.set(profil);
        this.rol.set(profil.rol);
      } else {
        this.profile.set(null);
        this.rol.set(null);
      }
      this.ready.set(true);
    });
  }

  async register(nume: string, email: string, parola: string): Promise<void> {
    const cleanName = nume.trim();
    const cleanEmail = email.trim();
    this.mapOverlay.clear();
    const cred = await createUserWithEmailAndPassword(this.auth, cleanEmail, parola);
    const reqSeq = ++this.profileRequestSeq;
    this.lastUid = cred.user.uid;
    this.user.set(cred.user);
    this.profile.set(null);
    this.rol.set(null);

    await setDoc(doc(this.firestore, 'users', cred.user.uid), {
      nume: cleanName,
      email: cleanEmail,
      rol: 'vizitator',
      created_at: serverTimestamp(),
    });
    if (reqSeq !== this.profileRequestSeq || this.auth.currentUser?.uid !== cred.user.uid) {
      return;
    }
    this.profile.set({
      id: cred.user.uid,
      nume: cleanName,
      email: cleanEmail,
      rol: 'vizitator',
    });
    this.rol.set('vizitator');
  }

  async login(email: string, parola: string): Promise<void> {
    this.mapOverlay.clear();
    const cred = await signInWithEmailAndPassword(this.auth, email.trim(), parola);
    const reqSeq = ++this.profileRequestSeq;
    this.lastUid = cred.user.uid;
    this.user.set(cred.user);
    this.profile.set(null);
    this.rol.set(null);

    const profil = await this.citesteProfil(cred.user);
    if (reqSeq !== this.profileRequestSeq || this.auth.currentUser?.uid !== cred.user.uid) {
      return;
    }
    this.profile.set(profil);
    this.rol.set(profil.rol);
  }

  async refreshProfile(): Promise<void> {
    const current = this.user();
    if (!current) {
      return;
    }
    const reqSeq = ++this.profileRequestSeq;
    const profil = await this.citesteProfil(current);
    if (reqSeq !== this.profileRequestSeq || this.auth.currentUser?.uid !== current.uid) {
      return;
    }
    this.profile.set(profil);
    this.rol.set(profil.rol);
  }

  async logout(): Promise<void> {
    this.profileRequestSeq++;
    this.mapOverlay.clear();
    await signOut(this.auth);
    this.lastUid = null;
    this.user.set(null);
    this.profile.set(null);
    this.rol.set(null);
  }

  /** Așteaptă verificarea sesiunii inițiale (folosit de guard-uri) */
  async waitReady(): Promise<void> {
    while (!this.ready()) {
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  private async citesteProfil(user: User): Promise<UserProfile> {
    try {
      const snap = await getDoc(doc(this.firestore, 'users', user.uid));
      const data = snap.data();
      return {
        id: user.uid,
        nume: (data?.['nume'] as string) || user.email?.split('@')[0] || 'Utilizator',
        email: (data?.['email'] as string) || user.email || '',
        rol: normalizeRol(data?.['rol']),
        created_at: (data?.['created_at'] as Timestamp | undefined) ?? null,
      };
    } catch (error) {
      console.error('Nu s-a putut citi profilul utilizatorului din Firestore.', error);
      return {
        id: user.uid,
        nume: user.email?.split('@')[0] || 'Utilizator',
        email: user.email || '',
        rol: 'vizitator',
      };
    }
  }
}
