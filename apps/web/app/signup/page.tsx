"use client";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignUpFlow } from "@/components/auth/SignUpFlow";
import { EmailSignUpFlow } from "@/components/auth/EmailAuth";
import { isBackend } from "@/lib/supabase/env";

export default function SignUpPage() {
  return (
    <AuthFrame titleKey="doc.signup">
      {isBackend() ? <EmailSignUpFlow /> : <SignUpFlow />}
    </AuthFrame>
  );
}
