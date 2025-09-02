export interface DeployedNFTContract {
  address: string
  name: string
  symbol: string
  baseURI: string
  deployedAt: string // ISO timestamp
  transactionHash: string
}

const STORAGE_KEY = 'deployed_nft_contracts'

/**
 * Save a deployed contract to local storage
 */
export function saveDeployedContract(
  safeAddress: string, 
  contract: DeployedNFTContract
): void {
  const contracts = getDeployedContracts(safeAddress)
  
  // Check if contract already exists (by address)
  const existingIndex = contracts.findIndex(c => c.address === contract.address)
  
  if (existingIndex >= 0) {
    // Update existing contract
    contracts[existingIndex] = contract
  } else {
    // Add new contract
    contracts.push(contract)
  }
  
  const storageData = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  storageData[safeAddress] = contracts
  localStorage.setItem(STORAGE_KEY, JSON.stringify(storageData))
}

/**
 * Get all deployed contracts for a specific Safe address
 */
export function getDeployedContracts(safeAddress: string): DeployedNFTContract[] {
  try {
    const storageData = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return storageData[safeAddress] || []
  } catch (error) {
    console.error('Error loading deployed contracts:', error)
    return []
  }
}

/**
 * Remove a deployed contract from local storage
 */
export function removeDeployedContract(safeAddress: string, contractAddress: string): void {
  const contracts = getDeployedContracts(safeAddress)
  const filteredContracts = contracts.filter(c => c.address !== contractAddress)
  
  const storageData = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  storageData[safeAddress] = filteredContracts
  localStorage.setItem(STORAGE_KEY, JSON.stringify(storageData))
}

/**
 * Clear all deployed contracts for a Safe address
 */
export function clearDeployedContracts(safeAddress: string): void {
  const storageData = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  delete storageData[safeAddress]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(storageData))
}
