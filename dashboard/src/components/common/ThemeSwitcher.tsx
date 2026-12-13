import { useEffect, useRef, useState } from "react";
import { Check, Laptop2, Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTheme, type ThemePreference } from "@shared/contexts/themeContext";

const preferences: ThemePreference[] = ["light", "dark", "system"];

export default function ThemeSwitcher() {
  const { t } = useTranslation();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(preferences.indexOf(preference));
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    rootRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitemradio"][aria-checked="true"]')
      ?.focus();
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);

  const CurrentIcon = resolvedTheme === "dark" ? Moon : Sun;

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    let nextIndex: number;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (focusedIndex + 1) % preferences.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (focusedIndex - 1 + preferences.length) % preferences.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = preferences.length - 1;
    } else if (event.key === "Escape") {
      setOpen(false);
      toggleRef.current?.focus();
      event.preventDefault();
      return;
    } else {
      return;
    }

    event.preventDefault();
    setFocusedIndex(nextIndex);
    const menuItems = rootRef.current?.querySelectorAll<HTMLButtonElement>(
      '[role="menuitemradio"]',
    );
    menuItems?.[nextIndex]?.focus();
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={toggleRef}
        type="button"
        aria-label={t("theme.toggle", { theme: t(`theme.${preference}`) })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="theme-menu"
        title={t("theme.toggle", { theme: t(`theme.${preference}`) })}
        onClick={() => {
          setFocusedIndex(preferences.indexOf(preference));
          setOpen((current) => !current);
        }}
        className="grid size-11 place-items-center rounded-control border border-line bg-surface text-ink-muted transition hover:bg-surface-subtle focus-visible:ring-4 focus-visible:ring-blue-100"
      >
        <CurrentIcon size={19} aria-hidden="true" />
      </button>
      {open && (
        <div
          id="theme-menu"
          role="menu"
          aria-label={t("theme.label")}
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-full z-50 mt-2 w-44 rounded-card border border-line bg-surface p-1.5 text-ink shadow-lg"
        >
          {preferences.map((item, index) => {
            const ItemIcon =
              item === "light" ? Sun : item === "dark" ? Moon : Laptop2;
            return (
              <button
                key={item}
                type="button"
                role="menuitemradio"
                aria-checked={preference === item}
                tabIndex={focusedIndex === index ? 0 : -1}
                onFocus={() => setFocusedIndex(index)}
                onClick={() => {
                  setPreference(item);
                  setOpen(false);
                  toggleRef.current?.focus();
                }}
                className="flex min-h-10 w-full items-center gap-3 rounded-control px-3 text-left text-sm font-medium text-ink transition hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-brand"
              >
                <ItemIcon size={17} aria-hidden="true" />
                <span className="flex-1">{t(`theme.${item}`)}</span>
                {preference === item && <Check size={16} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
