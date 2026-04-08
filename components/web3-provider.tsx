"use client"

import type React from "react"
import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import { ethers } from "ethers"
import { useToast } from "@/components/ui/use-toast"
import { fetchWalletBalances } from "@/lib/wallet-balances"
import { getDummyBalances, getDummyWalletAddress, isDummyWalletEnabled } from "@/lib/dummy-wallet"

import dETHAbi from "@/lib/abis/dETH.json"
import sETHAbi from "@/lib/abis/sETH.json"
import governanceAbi from "@/lib/abis/governance.json"
import stakingDashboardAbi from "@/lib/abis/stakingDashboard.json"

const DETH_ADDRESS = process.env.NEXT_PUBLIC_DETH_ADDRESS || "0x520d7dAB4A5bCE6ceA323470dbffCea14b78253a"
const SETH_ADDRESS = process.env.NEXT_PUBLIC_SETH_ADDRESS || "0x16b0cD88e546a90DbE380A63EbfcB487A9A05D8e"
const GOVERNANCE_ADDRESS = process.env.NEXT_PUBLIC_GOVERNANCE_ADDRESS || "0xD396FE92075716598FAC875D12E708622339FA3e"
const STAKING_DASHBOARD_ADDRESS = process.env.NEXT_PUBLIC_STAKING_DASHBOARD_ADDRESS || "0xd33e9676463597AfFF5bB829796836631F4e2f1f"

const HOLESKY_CHAIN_ID = Number(process.env.NEXT_PUBLIC_HOLESKY_CHAIN_ID) || 17000
const HOLESKY_RPC_URL = process.env.NEXT_PUBLIC_HOLESKY_RPC_URL || "https://holesky.drpc.org"

const BLOCK_REFRESH_MS = 3000
const FALLBACK_POLL_MS = 45_000
const FOCUS_DEBOUNCE_MS = 500

if (typeof window !== "undefined") {
  if (!process.env.NEXT_PUBLIC_HOLESKY_RPC_URL) {
    console.warn("Using fallback HOLESKY_RPC_URL; set NEXT_PUBLIC_HOLESKY_RPC_URL in .env.local for stability.")
  }
  if (!process.env.NEXT_PUBLIC_STAKING_DASHBOARD_ADDRESS) {
    console.warn("Using fallback STAKING_DASHBOARD_ADDRESS; set NEXT_PUBLIC_STAKING_DASHBOARD_ADDRESS in .env.local if different.")
  }
}

type Web3ContextType = {
  account: string | null
  provider: ethers.JsonRpcProvider | null
  browserProvider: ethers.BrowserProvider | null
  signer: ethers.JsonRpcSigner | null
  dETHContract: ethers.Contract | null
  sETHContract: ethers.Contract | null
  governanceContract: ethers.Contract | null
  stakingDashboardContract: ethers.Contract | null
  connectWallet: () => Promise<void>
  disconnectWallet: () => void
  isConnected: boolean
  chainId: number | null
  refreshBalances: () => Promise<void>
  networkName: string
  ethBalance: string
  dETHBalance: string
  sETHBalance: string
  balancesLoading: boolean
  balancesError: string | null
  isDummyWallet: boolean
}

const Web3Context = createContext<Web3ContextType>({
  account: null,
  provider: null,
  browserProvider: null,
  signer: null,
  dETHContract: null,
  sETHContract: null,
  governanceContract: null,
  stakingDashboardContract: null,
  connectWallet: async () => {},
  disconnectWallet: () => {},
  isConnected: false,
  chainId: null,
  refreshBalances: async () => {},
  networkName: "",
  ethBalance: "0",
  dETHBalance: "0",
  sETHBalance: "0",
  balancesLoading: false,
  balancesError: null,
  isDummyWallet: false,
})

export const useWeb3 = () => useContext(Web3Context)

export const Web3Provider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [account, setAccount] = useState<string | null>(null)
  const [provider, setProvider] = useState<ethers.JsonRpcProvider | null>(null)
  const [browserProvider, setBrowserProvider] = useState<ethers.BrowserProvider | null>(null)
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null)
  const [dETHContract, setDETHContract] = useState<ethers.Contract | null>(null)
  const [sETHContract, setSETHContract] = useState<ethers.Contract | null>(null)
  const [governanceContract, setGovernanceContract] = useState<ethers.Contract | null>(null)
  const [stakingDashboardContract, setStakingDashboardContract] = useState<ethers.Contract | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [chainId, setChainId] = useState<number | null>(null)
  const [networkName, setNetworkName] = useState("")
  const [ethBalance, setEthBalance] = useState("0")
  const [dETHBalance, setDETHBalance] = useState("0")
  const [sETHBalance, setSETHBalance] = useState("0")
  const [balancesLoading, setBalancesLoading] = useState(false)
  const [balancesError, setBalancesError] = useState<string | null>(null)
  const [isDummyWallet, setIsDummyWallet] = useState(false)

  const { toast } = useToast()
  const hasShownConnectToastRef = useRef(false)
  const accountRef = useRef<string | null>(null)
  const providerRef = useRef<ethers.JsonRpcProvider | null>(null)
  const browserProviderRef = useRef<ethers.BrowserProvider | null>(null)
  const lastBlockRefreshRef = useRef(0)
  const connectWalletRef = useRef<() => Promise<void>>(async () => {})
  const disconnectWalletRef = useRef<() => void>(() => {})

  accountRef.current = account
  providerRef.current = provider
  browserProviderRef.current = browserProvider

  const applyDummyConnection = useCallback(() => {
    const b = getDummyBalances()
    setIsDummyWallet(true)
    setAccount(getDummyWalletAddress())
    setNetworkName("Dummy (dev)")
    setIsConnected(true)
    setChainId(HOLESKY_CHAIN_ID)
    setProvider(null)
    setBrowserProvider(null)
    setSigner(null)
    setDETHContract(null)
    setSETHContract(null)
    setGovernanceContract(null)
    setStakingDashboardContract(null)
    setEthBalance(b.eth)
    setDETHBalance(b.dETH)
    setSETHBalance(b.sETH)
    setBalancesError(null)
    setBalancesLoading(false)
    toast({
      title: "Dummy wallet connected",
      description: "UI-only mode — no MetaMask or RPC. Contract actions will not work.",
    })
  }, [toast])

  const loadBalancesFrom = useCallback(
    async (
      addr: string,
      readProvider: ethers.JsonRpcProvider,
      ethProv: ethers.Provider | undefined,
      silent: boolean,
    ) => {
      if (!silent) setBalancesLoading(true)
      setBalancesError(null)
      try {
        const b = await fetchWalletBalances({
          account: addr,
          readProvider,
          ethBalanceProvider: ethProv,
          dETHAddress: DETH_ADDRESS,
          sETHAddress: SETH_ADDRESS,
          dETHAbi: dETHAbi as ethers.InterfaceAbi,
          sETHAbi: sETHAbi as ethers.InterfaceAbi,
        })
        setEthBalance(b.ethBalance)
        setDETHBalance(b.dETHBalance)
        setSETHBalance(b.sETHBalance)
      } catch (e) {
        console.error("Error loading balances:", e)
        setBalancesError(e instanceof Error ? e.message : "Failed to load balances")
      } finally {
        if (!silent) setBalancesLoading(false)
      }
    },
    [],
  )

  const disconnectWallet = useCallback(() => {
    setIsDummyWallet(false)
    setAccount(null)
    setSigner(null)
    setProvider(null)
    setBrowserProvider(null)
    setDETHContract(null)
    setSETHContract(null)
    setGovernanceContract(null)
    setStakingDashboardContract(null)
    setIsConnected(false)
    setChainId(null)
    setNetworkName("")
    hasShownConnectToastRef.current = false
    setEthBalance("0")
    setDETHBalance("0")
    setSETHBalance("0")
    setBalancesError(null)
    setBalancesLoading(false)
    toast({ title: "Wallet Disconnected", description: "Your wallet has been disconnected." })
  }, [toast])

  disconnectWalletRef.current = disconnectWallet

  const refreshBalances = useCallback(async () => {
    if (isDummyWallet) {
      setBalancesLoading(true)
      const b = getDummyBalances()
      setEthBalance(b.eth)
      setDETHBalance(b.dETH)
      setSETHBalance(b.sETH)
      setBalancesError(null)
      setBalancesLoading(false)
      return
    }
    const addr = accountRef.current
    const prov = providerRef.current
    const bp = browserProviderRef.current
    if (!addr || !prov) return
    await loadBalancesFrom(addr, prov, bp ?? undefined, false)
  }, [isDummyWallet, loadBalancesFrom])

  const connectWallet = useCallback(async () => {
    if (typeof window === "undefined") return

    if (isDummyWalletEnabled()) {
      applyDummyConnection()
      return
    }

    const ethereum = window.ethereum
    if (!ethereum) {
      console.warn(
        "[CoinVault] No injected wallet. Install MetaMask or set NEXT_PUBLIC_DUMMY_WALLET=true for UI-only testing.",
      )
      return
    }

    try {
      const accounts = (await ethereum.request({ method: "eth_requestAccounts" })) as string[]
      const userAddress = accounts[0]
      const chainIdHex = await ethereum.request({ method: "eth_chainId" })
      const currentChainId = Number.parseInt(chainIdHex as string, 16)

      if (currentChainId !== HOLESKY_CHAIN_ID) {
        try {
          await ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: `0x${HOLESKY_CHAIN_ID.toString(16)}` }],
          })
        } catch (switchError: unknown) {
          const err = switchError as { code?: number }
          if (err.code === 4902) {
            await ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: `0x${HOLESKY_CHAIN_ID.toString(16)}`,
                  chainName: "Ethereum Testnet",
                  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
                  rpcUrls: [HOLESKY_RPC_URL],
                  blockExplorerUrls: ["https://holesky.etherscan.io"],
                },
              ],
            })
          } else {
            throw switchError
          }
        }
      }

      const directProvider = new ethers.JsonRpcProvider(HOLESKY_RPC_URL)

      try {
        const stakingCode = await directProvider.getCode(STAKING_DASHBOARD_ADDRESS)
        if (!stakingCode || stakingCode === "0x") {
          console.warn(
            "[CoinVault] No bytecode at STAKING_DASHBOARD_ADDRESS on this RPC; check env and network.",
          )
        }
      } catch {
        // non-fatal
      }

      if (!userAddress) {
        toast({
          title: "No account",
          description: "Wallet did not return an address.",
          variant: "destructive",
        })
        return
      }

      const browserProv = new ethers.BrowserProvider(ethereum)
      const web3Signer = await browserProv.getSigner()
      const network = await directProvider.getNetwork()

      setNetworkName("Connected")
      setAccount(userAddress)
      setProvider(directProvider)
      setBrowserProvider(browserProv)
      setSigner(web3Signer)
      setIsConnected(true)
      setChainId(Number(network.chainId))

      try {
        setDETHContract(new ethers.Contract(DETH_ADDRESS, dETHAbi, web3Signer))
        setSETHContract(new ethers.Contract(SETH_ADDRESS, sETHAbi, web3Signer))
        setGovernanceContract(new ethers.Contract(GOVERNANCE_ADDRESS, governanceAbi, web3Signer))
        setStakingDashboardContract(
          new ethers.Contract(STAKING_DASHBOARD_ADDRESS, stakingDashboardAbi, web3Signer),
        )
      } catch (contractError) {
        console.error("Error initializing contracts:", contractError)
        toast({
          title: "Contract Initialization Error",
          description: "There was an error initializing the smart contracts.",
          variant: "destructive",
        })
      }

      await loadBalancesFrom(userAddress, directProvider, browserProv, false)

      if (!hasShownConnectToastRef.current) {
        toast({
          title: "Wallet Connected",
          description: `Connected to ${userAddress.substring(0, 6)}...${userAddress.substring(38)}`,
        })
        hasShownConnectToastRef.current = true
      }
    } catch (error) {
      console.error("Error connecting wallet:", error)
      toast({
        title: "Connection Failed",
        description: "Failed to connect wallet. Please try again.",
        variant: "destructive",
      })
    }
  }, [toast, loadBalancesFrom, applyDummyConnection])

  connectWalletRef.current = connectWallet

  useEffect(() => {
    if (isDummyWalletEnabled()) return

    const eth = window.ethereum
    if (!eth) return

    const handleAccountsChanged = (accounts: unknown) => {
      const list = accounts as string[]
      if (list.length === 0) {
        disconnectWalletRef.current()
        return
      }
      void connectWalletRef.current()
    }

    const handleChainChanged = (chainIdHex: unknown) => {
      const newChainId = Number.parseInt(chainIdHex as string, 16)
      setChainId(newChainId)
      if (newChainId !== HOLESKY_CHAIN_ID) {
        toast({
          title: "Wrong Network",
          description: "Please switch to the correct network",
          variant: "destructive",
        })
        setIsConnected(false)
        setNetworkName("")
        hasShownConnectToastRef.current = false
        setProvider(null)
        setBrowserProvider(null)
        setSigner(null)
        setDETHContract(null)
        setSETHContract(null)
        setGovernanceContract(null)
        setStakingDashboardContract(null)
        setEthBalance("0")
        setDETHBalance("0")
        setSETHBalance("0")
        setBalancesError(null)
      } else {
        setNetworkName("Connected")
        void connectWalletRef.current()
      }
    }

    eth.on("accountsChanged", handleAccountsChanged)
    eth.on("chainChanged", handleChainChanged)
    return () => {
      eth.removeListener("accountsChanged", handleAccountsChanged)
      eth.removeListener("chainChanged", handleChainChanged)
    }
  }, [toast])

  useEffect(() => {
    if (isDummyWalletEnabled()) return
    const eth = window.ethereum
    if (!eth) return
    void (async () => {
      try {
        const accounts = (await eth.request({ method: "eth_accounts" })) as string[]
        if (accounts.length > 0) await connectWalletRef.current()
      } catch (error) {
        console.error("Error checking connection:", error)
      }
    })()
  }, [])

  useEffect(() => {
    if (isDummyWallet || !provider || !isConnected || !account) return

    const runSilentRefresh = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return
      const addr = accountRef.current
      const prov = providerRef.current
      const bp = browserProviderRef.current
      if (!addr || !prov) return
      void loadBalancesFrom(addr, prov, bp ?? undefined, true)
    }

    const onBlock = () => {
      const now = Date.now()
      if (now - lastBlockRefreshRef.current < BLOCK_REFRESH_MS) return
      lastBlockRefreshRef.current = now
      runSilentRefresh()
    }

    provider.on("block", onBlock)

    const pollId = window.setInterval(() => {
      if (document.visibilityState === "visible") runSilentRefresh()
    }, FALLBACK_POLL_MS)

    let focusTimer: ReturnType<typeof setTimeout> | undefined
    const onFocus = () => {
      if (focusTimer) clearTimeout(focusTimer)
      focusTimer = setTimeout(runSilentRefresh, FOCUS_DEBOUNCE_MS)
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") runSilentRefresh()
    }

    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      provider.off("block", onBlock)
      window.clearInterval(pollId)
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVisibility)
      if (focusTimer) clearTimeout(focusTimer)
    }
  }, [isDummyWallet, provider, isConnected, account, loadBalancesFrom])

  return (
    <Web3Context.Provider
      value={{
        account,
        provider,
        browserProvider,
        signer,
        dETHContract,
        sETHContract,
        governanceContract,
        stakingDashboardContract,
        connectWallet,
        disconnectWallet,
        isConnected,
        chainId,
        refreshBalances,
        networkName,
        ethBalance,
        dETHBalance,
        sETHBalance,
        balancesLoading,
        balancesError,
        isDummyWallet,
      }}
    >
      {children}
    </Web3Context.Provider>
  )
}
