'use client'

import { useRouter } from 'next/navigation'
import { Check, Globe } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import {
  type SupportedLocale,
  SUPPORTED_LANGUAGES,
} from '@/lib/i18n'
import { useTranslation } from '@/components/language-provider'
export function LanguageSettingsScreen() {
  const router = useRouter()
  const { language, setLanguage, t } = useTranslation()
  return (
    <div className="flex flex-1 flex-col" data-testid="language-settings-screen">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.languageScreen.title}
        onBack={() => router.back()}
        backLabel="Kembali"
        backTestId="language-settings-back"
      />

      <div className="flex flex-1 flex-col gap-5 px-5 py-6 md:px-10">
        <div className="flex items-start gap-2.5 rounded-[12px] border border-dashed border-border/60 bg-card/60 px-3.5 py-3 text-xs text-muted-foreground">
          <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p>{t.languageScreen.subtitle}</p>
        </div>

        <div className="divide-y divide-border/40 overflow-hidden rounded-[12px] border border-border/60 bg-card shadow-sm">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              data-testid={`language-option-${lang.code}`}
              onClick={() => void setLanguage(lang.code)}
              className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-muted"
            >
              <div>
                <span className="block text-sm font-medium text-foreground">{lang.name}</span>
                <span className="block text-xs text-muted-foreground">{lang.translator}</span>
              </div>
              {language === lang.code && (
                <Check className="size-4 text-primary" data-testid="language-selected-check" />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
