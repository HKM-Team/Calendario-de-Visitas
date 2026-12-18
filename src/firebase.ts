import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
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
