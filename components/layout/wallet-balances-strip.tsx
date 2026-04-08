"use client"

import { useWeb3 } from "@/components/web3-provider"
import { WalletBalancesPanel } from "@/components/wallet-balances-panel"

export function WalletBalancesStrip() {
  const { isConnected, ethBalance, dETHBalance, sETHBalance, balancesLoading, balancesError } = useWeb3()

  if (!isConnected) return null

  return (
    <div className="border-b border-lightblue-200 bg-white/95 shadow-sm backdrop-blur-sm">
      <div className="container mx-auto max-w-[1400px]">
        <WalletBalancesPanel
          variant="strip"
          ethBalance={ethBalance}
          dETHBalance={dETHBalance}
          sETHBalance={sETHBalance}
          loading={balancesLoading}
          error={balancesError}
        />
      </div>
    </div>
  )
}
