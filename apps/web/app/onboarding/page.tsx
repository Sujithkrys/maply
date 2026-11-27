"use client";
import { Suspense } from "react";
import { Onboarding } from "@/components/onboarding/Onboarding";

export default function OnboardingPage() {
  return (
    // Onboarding reads ?next= with useSearchParams, which needs a Suspense boundary
    <Suspense fallback={null}>
      <Onboarding />
    </Suspense>
  );
}
