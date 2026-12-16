"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LANGS } from "@/i18n";
import { setLanguageAction } from "@/i18n/actions";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

const LABELS = { vi: "VI", en: "EN" } as const;

export function LanguageSwitcher() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label={t.common.language} className="inline-flex rounded-md border bg-card p-0.5 text-xs">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={l === lang}
          onClick={() =>
            start(async () => {
              await setLanguageAction(l);
              router.refresh();
            })
          }
          className={cn(
            "rounded px-2 py-1 font-medium transition-colors",
            l === lang ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
