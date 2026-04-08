"use client"

import { useWeb3 } from "@/components/web3-provider"

export function DummyWalletBanner() {
  const { isDummyWallet } = useWeb3()

  if (!isDummyWallet) return null

  return (
    <div
      role="status"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-950"
    >
      <strong className="font-semibold">Dummy wallet mode</strong>
      <span className="mx-2 text-amber-800">—</span>
      <span className="text-amber-900">
        No real chain or contracts. Remove{" "}
        <code className="rounded bg-amber-200/80 px-1 py-0.5 font-mono text-xs">NEXT_PUBLIC_DUMMY_WALLET</code> for
        production.
      </span>
    </div>
  )
}
