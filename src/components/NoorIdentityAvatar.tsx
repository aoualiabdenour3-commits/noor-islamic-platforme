import { Flower2, MoonStar, Shapes, Sparkles, Star, Sunrise } from "lucide-react";
import { AvatarPortrait } from "./NoorAvatarPicker";
import { createAvatarConfiguration, type AvatarConfiguration } from "../services/backend/profile";
import type { OnboardingAvatarId } from "../services/onboarding";

const SYMBOLS = {
  "pattern-geometric": Shapes,
  "pattern-star": Star,
  "pattern-arch": Sunrise,
  "pattern-rosette": Flower2,
  "symbol-crescent": MoonStar,
  "symbol-lantern": Sparkles,
} as const;

export default function NoorIdentityAvatar({
  avatarId,
  name,
  label,
  configuration,
  className = "",
}: {
  avatarId: OnboardingAvatarId;
  name: string;
  label: string;
  configuration?: AvatarConfiguration;
  className?: string;
}) {
  const person = avatarId.match(/^person-(brother|sister)-(\d+)$/);
  if (person) {
    const personConfiguration =
      configuration ??
      createAvatarConfiguration(person[1] as "brother" | "sister", Number(person[2]));
    return (
      <AvatarPortrait
        configuration={personConfiguration}
        label={label}
        className={`noor-identity-avatar ${className}`}
      />
    );
  }

  if (avatarId.startsWith("initial-")) {
    return (
      <span
        className={`noor-identity-avatar noor-identity-avatar--${avatarId} ${className}`}
        role="img"
        aria-label={label}
      >
        {(name.trim().charAt(0) || "ن").toLocaleUpperCase()}
      </span>
    );
  }

  const Icon = SYMBOLS[avatarId as keyof typeof SYMBOLS] ?? MoonStar;
  return (
    <span
      className={`noor-identity-avatar noor-identity-avatar--${avatarId} ${className}`}
      role="img"
      aria-label={label}
    >
      <Icon aria-hidden="true" size={28} strokeWidth={1.6} />
      {avatarId.startsWith("pattern-") && (
        <span className="identity-avatar-orbit" aria-hidden="true" />
      )}
    </span>
  );
}
