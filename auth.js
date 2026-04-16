// Auth: session + provider abstraction
(function() {
    const SESSION_KEY = 'campusconnect_auth_session';
    const DEMO_MODE = window.ENABLE_DEMO_MODE === true;

    const Auth = {
        async signInWithEmail(email, password) {
            if (window.firebase && firebase.auth) {
                return this.signInWithFirebase(email, password);
            }
            if (window.BACKEND_AUTH_URL) {
                return this.signInWithBackend(email, password);
            }
            throw new Error('Real authentication is not available. Configure Firebase or backend auth.');
        },

        async signInWithFirebase(email, password) {
            if (!window.firebase || !firebase.auth) {
                throw new Error('Firebase authentication is not available.');
            }

            const cred = await firebase.auth().signInWithEmailAndPassword(email, password);
            const idToken = await cred.user.getIdToken();
            const user = {
                uid: cred.user.uid,
                id: cred.user.uid,
                email: cred.user.email,
                displayName: cred.user.displayName || '',
                provider: 'firebase'
            };

            const session = {
                provider: 'firebase',
                user,
                idToken,
                createdAt: Date.now()
            };

            this.persistSession(session);
            return session;
        },

        async signInWithBackend(email, password) {
            const authUrl = window.BACKEND_AUTH_URL;
            if (!authUrl) {
                throw new Error('Backend authentication URL is not configured.');
            }

            const response = await fetch(`${authUrl}/api/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                throw new Error(errorData?.error || 'Backend login failed.');
            }

            const data = await response.json();
            if (!data?.token || !data?.user) {
                throw new Error('Invalid backend authentication response.');
            }

            const session = {
                provider: 'backend',
                user: data.user,
                idToken: data.token,
                createdAt: Date.now()
            };
            this.persistSession(session);
            return session;
        },

        async signInWithDemo(role) {
            if (!DEMO_MODE) {
                throw new Error('Demo mode is disabled in production.');
            }

            const demoUsers = {
                admin: { uid: 'demo_admin', email: 'admin@demo.local', role: 'admin', fullName: 'Admin Demo User' },
                faculty: { uid: 'demo_faculty', email: 'faculty@demo.local', role: 'faculty', fullName: 'Faculty Demo User' },
                student: { uid: 'demo_student', email: 'student@demo.local', role: 'student', fullName: 'Student Demo User' },
                parent: { uid: 'demo_parent', email: 'parent@demo.local', role: 'parent', fullName: 'Parent Demo User' }
            };

            const user = demoUsers[role];
            if (!user) {
                throw new Error('Invalid demo role.');
            }

            const session = {
                provider: 'demo',
                user,
                idToken: null,
                createdAt: Date.now()
            };

            this.persistSession(session);
            return session;
        },

        persistSession(session) {
            if (!session || !session.user) return;

            const storedSession = {
                provider: session.provider,
                user: {
                    ...session.user,
                    id: session.user.uid || session.user.id || null
                },
                createdAt: session.createdAt || Date.now()
            };

            if (session.provider !== 'firebase' && session.idToken) {
                storedSession.idToken = session.idToken;
            }

            try {
                localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
            } catch (_) {
                console.warn('Failed to persist auth session to localStorage.');
            }
        },

        getStoredSession() {
            try {
                return JSON.parse(localStorage.getItem(SESSION_KEY));
            } catch (_) {
                return null;
            }
        },

        getCurrentUser() {
            const storedSession = this.getStoredSession();

            if (window.firebase && firebase.auth) {
                const firebaseUser = firebase.auth().currentUser;
                if (firebaseUser) {
                    const mergedUser = {
                        id: firebaseUser.uid,
                        uid: firebaseUser.uid,
                        email: firebaseUser.email,
                        displayName: firebaseUser.displayName || storedSession?.user?.displayName || '',
                        provider: 'firebase',
                        ...storedSession?.user
                    };
                    return mergedUser;
                }
            }

            if (storedSession?.provider === 'demo' && !DEMO_MODE) {
                return null;
            }
            return storedSession?.user || null;
        },

        async getIdToken() {
            if (window.firebase && firebase.auth && firebase.auth().currentUser) {
                try {
                    return await firebase.auth().currentUser.getIdToken();
                } catch (error) {
                    console.warn('Failed to get Firebase ID token:', error);
                }
            }
            const session = this.getStoredSession();
            if (session?.provider === 'demo' && !DEMO_MODE) {
                return null;
            }
            return session?.idToken || null;
        },

        async loadSession() {
            const stored = this.getStoredSession();

            if (window.firebase && firebase.auth) {
                const firebaseUser = firebase.auth().currentUser;
                if (firebaseUser) {
                    const idToken = await firebaseUser.getIdToken();
                    const session = {
                        provider: 'firebase',
                        user: {
                            id: firebaseUser.uid,
                            uid: firebaseUser.uid,
                            email: firebaseUser.email,
                            displayName: firebaseUser.displayName || stored?.user?.displayName || '',
                            provider: 'firebase',
                            ...stored?.user
                        },
                        idToken,
                        createdAt: Date.now()
                    };
                    this.persistSession(session);
                    return session;
                }
            }

            if (stored?.provider === 'demo' && !DEMO_MODE) {
                return null;
            }
            return stored;
        },

        clearSession() {
            localStorage.removeItem(SESSION_KEY);
        },

        async signOut() {
            if (window.firebase && firebase.auth) {
                try {
                    await firebase.auth().signOut();
                } catch (error) {
                    console.warn('Firebase sign out failed.', error);
                }
            }
            this.clearSession();
        },

        isDemoEnabled() {
            return DEMO_MODE;
        }
    };

    window.Auth = Auth;
})();


