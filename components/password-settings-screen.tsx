'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { useTranslation } from '@/components/language-provider'
import { initDB, getSettingByKey, setSetting } from '@/lib/db'
import { PasswordScreen } from '@/components/password-screen'

type PasswordState = 'idle' | 'set' | 'verify' | 'menu'

/**
 * "Kata sandi" settings screen (PRD-07 §2.1).
 * - If no PIN: set a new 4-digit PIN (with confirmation)
 * - If PIN active: verify PIN → menu (Matikan / Ubah kata sandi)
 */
export function PasswordSettingsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [state, setState] = useState<PasswordState>('idle')
  const [status, setStatus] = useState<'Mati' | 'Aktif'>('Mati')

  const load = useCallback(async () => {
    await initDB()
    const setting = await getSettingByKey('app_pin')
    setStatus(setting?.ZDATA ? 'Aktif' : 'Mati')
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleSetPin = async (pin: string) => {
    await setSetting('app_pin', pin)
    setStatus('Aktif')
    setState('idle')
  }

  const handleDisablePin = async () => {
    await setSetting('app_pin', '')
    setStatus('Mati')
    setState('idle')
  }

  const handleChangePin = () => {
    setState('set')
  }

  const handleVerifySuccess = () => {
    setState('menu')
  }

  // Render PIN entry screens
  if (state === 'set') {
    return <PasswordScreen mode="set" onPinSet={handleSetPin} onCancel={() => setState('idle')} />
  }

  if (state === 'verify') {
    return (
      <PasswordScreen
        mode="verify"
        onPinVerified={handleVerifySuccess}
        onCancel={() => setState('idle')}
      />
    )
  }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={t.nav.more}
        title={t.passcode.title}
        onBack={() => router.back()}
        backTestId="password-back"
      />

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-6 md:px-10">
        <div className="rounded-[12px] border border-dashed border-border/60 bg-card/50 px-4 py-3 text-xs text-pretty text-muted-foreground">
          <p>
            {t.passcode.helpText}
          </p>
        </div>

        <div className="rounded-[12px] border border-border/60 bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-[12px] bg-muted text-muted-foreground">
                <Lock className="size-4" />
              </span>
              <div>
                <p className="text-sm font-medium">{t.passcode.title}</p>
                <p className="text-xs text-muted-foreground">{status === 'Mati' ? t.passcode.off : t.passcode.on}</p>
              </div>
            </div>
            {status === 'Mati' ? (
              <Button className="h-10 rounded-[12px] px-4 font-bold" onClick={() => setState('set')} data-testid="password-set">
                {t.passcode.turnOn}
              </Button>
            ) : (
              <Button className="h-10 rounded-[12px] px-4 font-bold" onClick={() => setState('verify')} data-passwordid="password-manage">
                {t.passcode.change}
              </Button>
            )}
          </div>
        </div>

        {state === 'menu' && (
          <div className="space-y-3 rounded-[12px] border border-border/60 bg-card p-4 shadow-sm" data-passwordid="password-menu">
            <p className="text-sm font-medium">Kata sandi aktif</p>
            <div className="flex gap-2">
              <Button variant="outline" className="h-10 flex-1 rounded-[12px]" onClick={handleChangePin} data-passwordid="password-change">
                Ubah kata sandi
              </Button>
              <Button variant="destructive" className="h-10 flex-1 rounded-[12px]" onClick={handleDisablePin} data-passwordid="password-disable">
                Matikan kata sandi
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
