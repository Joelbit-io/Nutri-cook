'use client';

import React, { useMemo, useEffect, useState } from 'react';
import { FirebaseProvider } from './provider';
import { initializeFirebase } from './index';

export function FirebaseClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Use a state to avoid hydration mismatch and ensure initialization only on client
  const [firebaseInstance, setFirebaseInstance] = useState<{
    app: any;
    auth: any;
    db: any;
  } | null>(null);

  useEffect(() => {
    const instances = initializeFirebase();
    setFirebaseInstance(instances);
  }, []);

  if (!firebaseInstance) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <FirebaseProvider 
      app={firebaseInstance.app} 
      auth={firebaseInstance.auth} 
      db={firebaseInstance.db}
    >
      {children}
    </FirebaseProvider>
  );
}
