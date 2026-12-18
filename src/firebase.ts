import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAaMYnxD63-i6BmPCFCI9qoYbEjVmPU1kc',
  authDomain: 'calendario-visitas-eae4e.firebaseapp.com',
  projectId: 'calendario-visitas-eae4e',
  storageBucket: 'calendario-visitas-eae4e.firebasestorage.app',
  messagingSenderId: '27548630144',
  appId: '1:27548630144:web:be5addbfbd7a924b4e70e5',
  measurementId: 'G-P4JECL3BMH',
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

let connectionChecked = false;

/**
 * Verifies Firestore connectivity after authentication is confirmed.
 * Never called before login so zero Firestore requests occur for unauthenticated visitors.
 */
export async function testFirestoreConnection(): Promise<void> {
  if (connectionChecked || !auth.currentUser) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Verifique sua configuração do Firebase Firestore: o cliente está offline.');
    }
  }
}
