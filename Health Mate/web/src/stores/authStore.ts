import { create } from 'zustand';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import i18n from '@/i18n';
import { getLanguageMeta } from '@/i18n/languages';
import type { UserProfile, UserRole } from '@/types/user';

interface AuthState {
  firebaseUser: User | null;
  profile: UserProfile | null;
  role: UserRole;
  loading: boolean;
  initAuthListener: () => () => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  firebaseUser: null,
  profile: null,
  role: 'patient',
  loading: true,

  initAuthListener: () => {
    let unsubProfile: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!user) {
        set({ firebaseUser: null, profile: null, role: 'patient', loading: false });
        return;
      }

      let claimRole: UserRole = 'patient';
      try {
        const token = await user.getIdTokenResult();
        const r = token.claims.role;
        if (r === 'admin' || r === 'staff' || r === 'patient') {
          claimRole = r;
        }
      } catch {
        claimRole = 'patient';
      }

      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          const data = snap.exists() ? (snap.data() as UserProfile) : null;
          const resolvedRole: UserRole =
            claimRole !== 'patient' ? claimRole : data?.role ?? 'patient';

          if (data?.preferredLanguage && data.preferredLanguage !== i18n.language) {
            window.localStorage.setItem('hm_language', data.preferredLanguage);
            const meta = getLanguageMeta(data.preferredLanguage);
            document.documentElement.dir = meta.rtl ? 'rtl' : 'ltr';
            document.documentElement.lang = data.preferredLanguage;
            void i18n.changeLanguage(data.preferredLanguage);
          }

          set({
            firebaseUser: user,
            profile: data,
            role: resolvedRole,
            loading: false,
          });
        },
        () => {
          set({
            firebaseUser: user,
            profile: null,
            role: claimRole,
            loading: false,
          });
        },
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  },

  logout: async () => {
    await signOut(auth);
    set({ firebaseUser: null, profile: null, role: 'patient', loading: false });
  },
}));
