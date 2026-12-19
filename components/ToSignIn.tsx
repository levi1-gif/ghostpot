'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { next } from '../lib/me';

// Sends somebody who is not signed in to the sign-in page, and back to where they wanted to go afterwards.
export default function ToSignIn({ back }: { back: string }) {
  const router = useRouter();
  useEffect(() => { next.set(back); router.replace('/enter'); }, [back, router]);
  return <main className="app" />;
}
