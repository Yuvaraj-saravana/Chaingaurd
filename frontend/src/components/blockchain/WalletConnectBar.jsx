import React, { useState, useEffect } from 'react';
import { Wallet, Settings, Check, X, ExternalLink } from 'lucide-react';
import {
  connectMetaMask,
  getConnectedWallet,
  getContractAddress,
  setContractAddress,
  hasMetaMask,
  ETHERSCAN_BASE_URL
} from '../../services/sepoliaService';

export default function WalletConnectBar() {
  const [wallet, setWallet] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [showConfig, setShowConfig] = useState(false);
  const [contractInput, setContractInput] = useState(getContractAddress());
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    getConnectedWallet().then(setWallet).catch(() => null);

    if (hasMetaMask()) {
      const handleAccountsChanged = (accounts) => {
        if (accounts.length === 0) {
          setWallet(null);
        } else {
          setWallet((prev) => ({ ...prev, address: accounts[0] }));
        }
      };
      window.ethereum.on?.('accountsChanged', handleAccountsChanged);
      return () => {
        window.ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
      };
    }
  }, []);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const connected = await connectMetaMask();
      setWallet({ address: connected.address, isSepolia: true });
    } catch (err) {
      setError(err.message || 'MetaMask connection failed.');
    } finally {
      setConnecting(false);
    }
  };

  const handleSaveContract = (e) => {
    e.preventDefault();
    setContractAddress(contractInput);
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      setShowConfig(false);
    }, 900);
  };

  const shortAddr = wallet?.address
    ? `${wallet.address.slice(0, 6)}...${wallet.address.slice(-4)}`
    : null;

  const contractAddr = getContractAddress();

  return (
    <div className="relative flex items-center space-x-2">
      {wallet?.address ? (
        <a
          href={`${ETHERSCAN_BASE_URL}/address/${wallet.address}`}
          target="_blank"
          rel="noreferrer"
          title="View connected MetaMask account on Sepolia Etherscan"
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-mono hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span>{shortAddr}</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
      ) : (
        <button
          onClick={handleConnect}
          disabled={connecting}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-medium transition disabled:opacity-60"
        >
          <Wallet className="h-3.5 w-3.5" />
          <span>{connecting ? 'Connecting...' : 'Connect MetaMask'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          setContractInput(getContractAddress());
          setShowConfig(!showConfig);
        }}
        title="Configure Sepolia Smart Contract Address"
        className={`p-1.5 rounded-lg border text-xs transition ${
          contractAddr
            ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
        }`}
      >
        <Settings className="h-3.5 w-3.5" />
      </button>

      {error && (
        <div className="absolute right-0 top-10 z-50 w-72 p-2.5 rounded-lg bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-[11px] shadow-lg">
          {error}
        </div>
      )}

      {showConfig && (
        <div className="absolute right-0 top-10 z-50 w-80 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Sepolia Contract Address
            </span>
            <button
              type="button"
              onClick={() => setShowConfig(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Paste the deployed <code className="font-mono">ChainGuardAnchor</code> address from Remix (Sepolia).
          </p>
          <form onSubmit={handleSaveContract} className="space-y-2">
            <input
              type="text"
              value={contractInput}
              onChange={(e) => setContractInput(e.target.value)}
              placeholder="0x..."
              className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center space-x-1.5 py-1.5 px-3 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              {savedNotice ? <Check className="h-3.5 w-3.5" /> : null}
              <span>{savedNotice ? 'Saved' : 'Save Contract Address'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
