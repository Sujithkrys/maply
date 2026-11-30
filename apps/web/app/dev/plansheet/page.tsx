import DevPlanSheet from "./DevPlanSheet";

/**
 * Dev-only review page for the Plan sheet card.
 * /dev/plansheet?unit=kokapet-heights~1201&lang=en|hi|te&w=1200&compact=1
 */
export default function Page() {
  if (process.env.NODE_ENV === "production") return null;
  return <DevPlanSheet />;
}
