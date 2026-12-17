import { Moon, Sun } from "lucide-react";

type ThemeSwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  compact?: boolean;
};

/** Noor's compact accessible theme switch, replacing the decorative pull cord. */
export default function ThemeSwitch({ checked, onCheckedChange, label, compact = false }: ThemeSwitchProps) {
  return (
    <button
      type="button"
      className={`theme-switch${compact ? " theme-switch--compact" : ""}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onCheckedChange(!checked)}
    >
      <span className="theme-switch-track" aria-hidden="true">
        <span className="theme-switch-thumb">{checked ? <Sun size={14} /> : <Moon size={14} />}</span>
      </span>
      <span className="theme-switch-label">{label}</span>
    </button>
  );
}
