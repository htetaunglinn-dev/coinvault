"use client"

import { memo } from "react"
import { cn } from "@/lib/utils"

export type WalletBalancesPanelVariant = "dropdown" | "strip"

type Props = {
  ethBalance: string
  dETHBalance: string
  sETHBalance: string
  loading?: boolean
  error?: string | null
  variant?: WalletBalancesPanelVariant
  className?: string
}

function formatDisplay(raw: string, decimals = 4) {
  const n = Number.parseFloat(raw)
  if (!Number.isFinite(n)) return "0.0000"
  return n.toFixed(decimals)
}

function WalletBalancesPanelInner({
  ethBalance,
  dETHBalance,
  sETHBalance,
  loading,
  error,
  variant = "dropdown",
  className,
}: Props) {
  const balanceRows = [
    { label: "ETH", value: ethBalance },
    { label: "dETH", value: dETHBalance },
    { label: "sETH", value: sETHBalance },
  ]

  if (variant === "strip") {
    return (
      <div className={cn("w-full px-4 py-2", className)}>
        {error && <p className="text-xs text-destructive text-center mb-1">{error}</p>}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm sm:gap-x-8">
          {balanceRows.map(({ label, value }) => (
            <div key={label} className="flex items-baseline gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
              <span className={cn("font-mono font-medium tabular-nums text-foreground", loading && "opacity-60")}>
                {loading ? "…" : formatDisplay(value)}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className={cn(className)}>
      <div className="space-y-2">
        {error && <p className="text-xs text-destructive">{error}</p>}
        {balanceRows.map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span className={cn("font-mono font-medium tabular-nums", loading && "opacity-60")}>
              {loading ? "…" : formatDisplay(value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export const WalletBalancesPanel = memo(WalletBalancesPanelInner)
