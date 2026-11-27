"use client";
import { Suspense } from "react";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignInFlow } from "@/components/auth/SignInFlow";

export default function SignInPage() {
  return (
    <AuthFrame titleKey="doc.signin">
      {/* SignInFlow reads ?next= with useSearchParams, which needs a Suspense boundary */}
      <Suspense fallback={null}>
        <SignInFlow />
      </Suspense>
    </AuthFrame>
  );
}
