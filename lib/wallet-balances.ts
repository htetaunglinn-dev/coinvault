import { ethers } from "ethers"

export type WalletBalancesFormatted = {
  ethBalance: string
  dETHBalance: string
  sETHBalance: string
}

export type FetchWalletBalancesParams = {
  account: string
  /** Used for ERC-20 `balanceOf` reads (consistent chain state). */
  readProvider: ethers.Provider
  /**
   * If set (e.g. `BrowserProvider`), used for native ETH `getBalance` so the value matches the wallet UI.
   * Otherwise `readProvider.getBalance` is used.
   */
  ethBalanceProvider?: ethers.Provider
  dETHAddress: string
  sETHAddress: string
  dETHAbi: ethers.InterfaceAbi
  sETHAbi: ethers.InterfaceAbi
}

/**
 * Fetches native ETH and ERC-20 balances in one batched `Promise.all`.
 */
export async function fetchWalletBalances({
  account,
  readProvider,
  ethBalanceProvider,
  dETHAddress,
  sETHAddress,
  dETHAbi,
  sETHAbi,
}: FetchWalletBalancesParams): Promise<WalletBalancesFormatted> {
  const ethProv = ethBalanceProvider ?? readProvider

  const dETH = new ethers.Contract(dETHAddress, dETHAbi, readProvider)
  const sETH = new ethers.Contract(sETHAddress, sETHAbi, readProvider)

  const [ethWei, dETHWei, sETHWei] = await Promise.all([
    ethProv.getBalance(account),
    dETH.balanceOf(account),
    sETH.balanceOf(account),
  ])

  return {
    ethBalance: ethers.formatEther(ethWei),
    dETHBalance: ethers.formatEther(dETHWei),
    sETHBalance: ethers.formatEther(sETHWei),
  }
}
