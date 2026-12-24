import { Outlet } from "react-router"

import { productName } from "@/components/page-title"
import { ThemeSwitch } from "@/components/theme-switch"

export function Frame() {
  return (
    <>
      <header className="flex h-12 items-center justify-between border-b px-4">
        <p className="font-semibold text-base">{productName}</p>
        <ThemeSwitch />
      </header>
      <main className="flex flex-col gap-8 p-4 pb-12">
        <Outlet />
      </main>
    </>
  )
}
