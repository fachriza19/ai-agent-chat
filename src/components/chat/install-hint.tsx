"use client"

import { CompassIcon, EllipsisIcon, ShareIcon, SmartphoneIcon, SquarePlusIcon, XIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { Install } from "@/lib/install"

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
  if (!install.showBanner) return null
  return (
    <section
      aria-label="Pasang aplikasi"
      className="mb-3 flex items-center gap-3 rounded-2xl border bg-card p-3 pr-1.5 text-card-foreground shadow-xs animate-in fade-in-0 slide-in-from-bottom-2"
    >
      <AppIcon size={40} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Pasang Asisten AI</p>
        <p className="text-xs text-pretty text-muted-foreground">Buka dari layar utama, layar penuh seperti aplikasi.</p>
      </div>
      {install.method === "steps" ? (
        <Button size="sm" onClick={onShowSteps}>
          Caranya
        </Button>
      ) : (
        <Button size="sm" onClick={() => void install.prompt()}>
          Instal
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" aria-label="Tutup" className="text-muted-foreground" onClick={install.dismissBanner}>
        <XIcon />
      </Button>
    </section>
  )
}

function Step({ number, icon, children }: { number: number; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground [&_svg]:size-5">
        {icon}
      </span>
      <p className="min-w-0 flex-1 text-[15px] text-pretty">
        <span className="sr-only">Langkah {number}: </span>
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
          <SheetTitle className="mt-2 text-lg">Pasang di layar utama</SheetTitle>
          <SheetDescription className="text-pretty">
            Asisten AI jadi punya ikon sendiri dan terbuka layar penuh, tanpa bilah browser.
          </SheetDescription>
        </SheetHeader>

        <ol className="flex flex-col gap-4 px-6 pt-3 pb-5">
          {install.inApp && (
            <Step number={1} icon={<CompassIcon />}>
              Buka halaman ini di <strong className="font-medium">Safari</strong> dulu. Browser di dalam aplikasi lain tidak
              bisa memasangnya.
            </Step>
          )}
          <Step number={first} icon={<ShareIcon />}>
            Ketuk <strong className="font-medium">Bagikan</strong> di bilah Safari. Jika tidak terlihat, ketuk{" "}
            <EllipsisIcon aria-label="tombol lainnya" className="inline size-4 align-[-3px]" /> dulu.
          </Step>
          <Step number={first + 1} icon={<SquarePlusIcon />}>
            Gulir ke bawah, lalu pilih <strong className="font-medium">Tambahkan ke Layar Utama</strong>.
          </Step>
          <Step number={first + 2} icon={<SmartphoneIcon />}>
            Ketuk <strong className="font-medium">Tambah</strong> di pojok kanan atas. Ikonnya muncul di layar utama.
          </Step>
        </ol>

        <p className="mx-6 rounded-xl bg-muted px-3.5 py-2.5 text-xs text-pretty text-muted-foreground">
          Aplikasi di layar utama menyimpan obrolan dan penyedia AI secara terpisah dari Safari, jadi yang sudah ada di Safari
          tidak ikut pindah.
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
            Mengerti
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
