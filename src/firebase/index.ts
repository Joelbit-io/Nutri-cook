'use client';

/**
 * Firebase Initialization and Exports
 * Ensures Firebase is only initialized once (Singleton pattern).
 * Last rules deployment triggered: 2024-05-24
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './config';

/**
 * Initializes and returns the Firebase app, auth, and firestore instances.
 * Uses a singleton pattern to prevent multiple initializations.
 */
export function initializeFirebase() {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  return { app, auth, db };
}

export * from './provider';
export * from './client-provider';
export * from './auth/use-user';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
