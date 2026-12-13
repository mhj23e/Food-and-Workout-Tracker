import type { Profile } from "@/lib/constants";

export const firstName = (p: Profile) => (p.display_name || p.email.split("@")[0] || "?").split(" ")[0];

export default function Avatar({ p, small }: { p: Profile; small?: boolean }) {
  const name = p.display_name || p.email;
  return (
    <span className={`av ${small ? "sm" : ""}`} style={{ background: p.color }} title={name}>
      {firstName(p).charAt(0).toUpperCase() || "?"}
    </span>
  );
}
