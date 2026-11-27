"use client";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignUpFlow } from "@/components/auth/SignUpFlow";

export default function SignUpPage() {
  return (
    <AuthFrame titleKey="doc.signup">
      <SignUpFlow />
    </AuthFrame>
  );
}
