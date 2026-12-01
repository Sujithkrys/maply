"use client";
import { Suspense } from "react";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignInFlow } from "@/components/auth/SignInFlow";
import { EmailSignInFlow } from "@/components/auth/EmailAuth";
import { isBackend } from "@/lib/supabase/env";

export default function SignInPage() {
  return (
    <AuthFrame titleKey="doc.signin">
      {/* both flows read ?next= with useSearchParams, which needs a Suspense boundary */}
      <Suspense fallback={null}>
        {isBackend() ? <EmailSignInFlow /> : <SignInFlow />}
      </Suspense>
    </AuthFrame>
  );
}
