import React, { useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import OnboardingFlow from '@/components/onboarding/OnboardingFlow';

export default function OnboardingPage() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isCompleted = localStorage.getItem('bsf_onboarding_completed') === 'true' || sessionStorage.getItem('bsf_onboarding_done') === 'true';
      const hasAuth = Boolean(localStorage.getItem('bsf_auth_token') || localStorage.getItem('bsf_user_profile') || document.cookie.includes('privy-token') || document.cookie.includes('bsf_session'));
      
      if (!router.query.force && (isCompleted || hasAuth)) {
        // Automatically mark completed and log in
        localStorage.setItem('bsf_onboarding_completed', 'true');
        sessionStorage.setItem('bsf_onboarding_done', 'true');
        router.replace('/?app=true');
      }
    }
  }, [router, router.query.force]);

  return (
    <>
      <Head>
        <title>NexPlay | Welcome</title>
      </Head>
      <OnboardingFlow onComplete={() => {
        localStorage.setItem('bsf_onboarding_completed', 'true');
        sessionStorage.setItem('bsf_onboarding_done', 'true');
        router.push('/?app=true');
      }} />
    </>
  );
}
