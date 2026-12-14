"use client"

import { CompassIcon, ShareIcon, SmartphoneIcon, SquarePlusIcon, XIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { Install } from "@/lib/install"
import { useLanguage } from "@/lib/i18n-client"

function AppIcon({ size }: { size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the home-screen icon itself, already the right size
    <img
      src="/icons/icon-192.png"
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-[22%] ring-1 ring-foreground/10"
    />
  )
}

type InstallBannerProps = {
  install: Install
  /** Opens the steps on iOS. */
  onShowSteps: () => void
}

/** A card above the message box on the empty chat, on phones that can still install the app. */
export function InstallBanner({ install, onShowSteps }: InstallBannerProps) {
  const { t } = useLanguage()
  if (!install.showBanner) return null
  return (
    <section
      aria-label={t("install.banner.aria")}
      className="mb-3 flex items-center gap-3 rounded-2xl border bg-card p-3 pr-1.5 text-card-foreground shadow-xs animate-in fade-in-0 slide-in-from-bottom-2"
    >
      <AppIcon size={40} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{t("install.banner.title", { name: t("app.name") })}</p>
        <p className="text-xs text-pretty text-muted-foreground">{t("install.banner.subtitle")}</p>
      </div>
      {install.method === "steps" ? (
        <Button size="sm" onClick={onShowSteps}>
          {t("install.banner.how")}
        </Button>
      ) : (
        <Button size="sm" onClick={() => void install.prompt()}>
          {t("install.banner.install")}
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" aria-label={t("common.close")} className="text-muted-foreground" onClick={install.dismissBanner}>
        <XIcon />
      </Button>
    </section>
  )
}

function Step({ number, icon, children }: { number: number; icon: ReactNode; children: ReactNode }) {
  const { t } = useLanguage()
  return (
    <li className="flex items-center gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground [&_svg]:size-5">
        {icon}
      </span>
      <p className="min-w-0 flex-1 text-[15px] text-pretty">
        <span className="sr-only">{t("install.steps.step", { n: number })}</span>
        {children}
      </p>
    </li>
  )
}

type InstallStepsProps = {
  install: Install
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** How to add the app to the iOS home screen, which only Safari's Share menu can do. */
export function InstallSteps({ install, open, onOpenChange }: InstallStepsProps) {
  const { t } = useLanguage()
  // Opening in Safari comes first when the page is inside another app.
  const first = install.inApp ? 2 : 1
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-w-lg gap-0 rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="items-center gap-2 px-6 pt-7 text-center">
          <AppIcon size={64} />
          <SheetTitle className="mt-2 text-lg">{t("install.steps.title")}</SheetTitle>
          <SheetDescription className="text-pretty">
            {t("install.steps.subtitle", { name: t("app.name") })}
          </SheetDescription>
        </SheetHeader>

        <ol className="flex flex-col gap-4 px-6 pt-3 pb-5">
          {install.inApp && (
            <Step number={1} icon={<CompassIcon />}>
              <span dangerouslySetInnerHTML={{ __html: t("install.steps.safari") }} />
            </Step>
          )}
          <Step number={first} icon={<ShareIcon />}>
            <span dangerouslySetInnerHTML={{ __html: t("install.steps.share") }} />
          </Step>
          <Step number={first + 1} icon={<SquarePlusIcon />}>
            <span dangerouslySetInnerHTML={{ __html: t("install.steps.add") }} />
          </Step>
          <Step number={first + 2} icon={<SmartphoneIcon />}>
            <span dangerouslySetInnerHTML={{ __html: t("install.steps.confirm") }} />
          </Step>
        </ol>

        <p className="mx-6 rounded-xl bg-muted px-3.5 py-2.5 text-xs text-pretty text-muted-foreground">
          {t("install.steps.note")}
        </p>

        <div className="px-6 pt-4">
          <Button
            size="lg"
            className="w-full"
            onClick={() => {
              install.dismissBanner()
              onOpenChange(false)
            }}
          >
            {t("install.steps.gotIt")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
