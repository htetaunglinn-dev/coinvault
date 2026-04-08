import { ethers } from "ethers"

/** Enable with `NEXT_PUBLIC_DUMMY_WALLET=true` in `.env.local` (development / UI testing only). */
export function isDummyWalletEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DUMMY_WALLET === "true"
}

const DEFAULT_ADDRESS = "0x1111111111111111111111111111111111111111"

export function getDummyWalletAddress(): string {
  const raw = process.env.NEXT_PUBLIC_DUMMY_WALLET_ADDRESS || DEFAULT_ADDRESS
  try {
    return ethers.getAddress(raw)
  } catch {
    return ethers.getAddress(DEFAULT_ADDRESS)
  }
}

export function getDummyBalances(): { eth: string; dETH: string; sETH: string } {
  return {
    eth: process.env.NEXT_PUBLIC_DUMMY_ETH_BALANCE ?? "12.3456",
    dETH: process.env.NEXT_PUBLIC_DUMMY_DETH_BALANCE ?? "3.2100",
    sETH: process.env.NEXT_PUBLIC_DUMMY_SETH_BALANCE ?? "1.5000",
  }
}
