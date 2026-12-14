import { BrowserProvider, Contract } from 'ethers';

export const SEPOLIA_CHAIN_ID_HEX = '0xaa36a7'; // 11155111
export const SEPOLIA_CHAIN_ID_DEC = 11155111;
export const ETHERSCAN_BASE_URL = 'https://sepolia.etherscan.io';

const CONTRACT_STORAGE_KEY = 'chainguard_sepolia_contract';
const TX_STORAGE_KEY = 'chainguard_sepolia_txs';

export const CHAIN_GUARD_ANCHOR_ABI = [
  'function registerPaper(string paperId, string subjectCode, string fileSha256Hash) external',
  'function updatePaperStatus(string paperId, string status, string fileSha256Hash) external',
  'function getPaper(string paperId) external view returns (string subjectCode, string fileSha256Hash, string status, address anchoredBy, uint256 updatedAt, bool exists)',
  'function getPaperCount() external view returns (uint256)',
  'event PaperAnchored(string indexed paperIdHash, string paperId, string subjectCode, string fileSha256Hash, string status, address indexed actor, uint256 timestamp)'
];

export function hasMetaMask() {
  return typeof window !== 'undefined' && Boolean(window.ethereum);
}

export function getContractAddress() {
  if (typeof window === 'undefined') return '';
  return (
    localStorage.getItem(CONTRACT_STORAGE_KEY) ||
    import.meta.env.VITE_SEPOLIA_CONTRACT_ADDRESS ||
    ''
  ).trim();
}

export function setContractAddress(address) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CONTRACT_STORAGE_KEY, (address || '').trim());
}

export function getSavedSepoliaTxs(paperId = null) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TX_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return paperId ? list.filter((t) => t.paperId === paperId) : list;
  } catch {
    return [];
  }
}

function saveSepoliaTx(entry) {
  if (typeof window === 'undefined') return;
  const existing = getSavedSepoliaTxs();
  const updated = [entry, ...existing].slice(0, 100);
  localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(updated));
}

export async function ensureSepoliaNetwork() {
  if (!hasMetaMask()) {
    throw new Error('MetaMask extension is not installed in this browser.');
  }

  const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
  if (currentChainId?.toLowerCase() === SEPOLIA_CHAIN_ID_HEX) return;

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }]
    });
  } catch (switchError) {
    if (switchError.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: SEPOLIA_CHAIN_ID_HEX,
            chainName: 'Sepolia Test Network',
            nativeCurrency: { name: 'SepoliaETH', symbol: 'ETH', decimals: 18 },
            rpcUrls: ['https://rpc.sepolia.org'],
            blockExplorerUrls: [ETHERSCAN_BASE_URL]
          }
        ]
      });
    } else {
      throw switchError;
    }
  }
}

export async function connectMetaMask() {
  if (!hasMetaMask()) {
    throw new Error('MetaMask extension is not installed. Please install MetaMask and refresh.');
  }

  await ensureSepoliaNetwork();
  const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
  if (!accounts || accounts.length === 0) {
    throw new Error('No MetaMask account authorized.');
  }

  return {
    address: accounts[0],
    chainId: SEPOLIA_CHAIN_ID_DEC
  };
}

export async function getConnectedWallet() {
  if (!hasMetaMask()) return null;
  const accounts = await window.ethereum.request({ method: 'eth_accounts' });
  if (!accounts || accounts.length === 0) return null;
  const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
  return {
    address: accounts[0],
    isSepolia: chainIdHex?.toLowerCase() === SEPOLIA_CHAIN_ID_HEX
  };
}

export async function anchorPaperOnSepolia({ paperId, subjectCode, fileSha256Hash }) {
  const contractAddress = getContractAddress();
  if (!contractAddress) {
    throw new Error('Sepolia Contract Address is not configured.');
  }

  await ensureSepoliaNetwork();
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const contract = new Contract(contractAddress, CHAIN_GUARD_ANCHOR_ABI, signer);

  const tx = await contract.registerPaper(paperId, subjectCode, fileSha256Hash);
  const receipt = await tx.wait();

  const record = {
    paperId,
    subjectCode,
    fileSha256Hash,
    status: 'REGISTERED',
    txHash: tx.hash,
    blockNumber: receipt?.blockNumber || null,
    from: await signer.getAddress(),
    contractAddress,
    etherscanUrl: `${ETHERSCAN_BASE_URL}/tx/${tx.hash}`,
    timestamp: new Date().toISOString()
  };

  saveSepoliaTx(record);
  return record;
}

export async function updatePaperStatusOnSepolia({ paperId, subjectCode = '', status, fileSha256Hash = '' }) {
  const contractAddress = getContractAddress();
  if (!contractAddress) {
    throw new Error('Sepolia Contract Address is not configured.');
  }

  await ensureSepoliaNetwork();
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const contract = new Contract(contractAddress, CHAIN_GUARD_ANCHOR_ABI, signer);

  const tx = await contract.updatePaperStatus(paperId, status, fileSha256Hash);
  const receipt = await tx.wait();

  const record = {
    paperId,
    subjectCode,
    fileSha256Hash,
    status,
    txHash: tx.hash,
    blockNumber: receipt?.blockNumber || null,
    from: await signer.getAddress(),
    contractAddress,
    etherscanUrl: `${ETHERSCAN_BASE_URL}/tx/${tx.hash}`,
    timestamp: new Date().toISOString()
  };

  saveSepoliaTx(record);
  return record;
}

export async function fetchPaperFromSepolia(paperId) {
  const contractAddress = getContractAddress();
  if (!contractAddress || !hasMetaMask()) return null;

  await ensureSepoliaNetwork();
  const provider = new BrowserProvider(window.ethereum);
  const contract = new Contract(contractAddress, CHAIN_GUARD_ANCHOR_ABI, provider);
  const res = await contract.getPaper(paperId);

  return {
    subjectCode: res[0],
    fileSha256Hash: res[1],
    status: res[2],
    anchoredBy: res[3],
    updatedAt: Number(res[4]),
    exists: res[5]
  };
}
