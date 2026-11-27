import Showroom from "./Showroom";

/** Dev-only showroom: every library item in a grid under studio-like lighting (/dev/library?cat=living&ids=a,b&view=iso). */
export default function Page() {
  if (process.env.NODE_ENV === "production") return null;
  return <Showroom />;
}
