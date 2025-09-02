import { createPublicClient, http, parseAbiItem, decodeEventLog, getContract } from 'viem'
import { arbitrumSepolia } from 'viem/chains'
import { RPC_URL } from './constants'
import { env } from '../env'
import { type DeployedNFTContract, getDeployedContracts, saveDeployedContract } from './deployed-contracts'

// Factory contract ABI for the Deploy event
const FACTORY_ABI = [
  parseAbiItem('event Deploy(address indexed addr, bytes32 indexed salt, address indexed deployer)')
]

// Simple721 ABI for getting contract metadata
const ERC721_ABI = [
  parseAbiItem('function name() view returns (string)'),
  parseAbiItem('function symbol() view returns (string)'),
  parseAbiItem('function tokenURI(uint256 tokenId) view returns (string)')
] as const

const FACTORY_ADDRESS = env.NEXT_PUBLIC_FACTORY_CONTRACT as `0x${string}`

// Create a public client for reading blockchain data
const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(RPC_URL)
})

/**
 * Discover deployed contracts by querying blockchain events
 * Falls back to local storage if RPC fails
 */
export async function discoverDeployedContracts(
  safeAddress: string,
  useCache: boolean = true
): Promise<DeployedNFTContract[]> {
  try {
    // First, try to get from cache if requested
    if (useCache) {
      const cachedContracts = getDeployedContracts(safeAddress)
      if (cachedContracts.length > 0) {
        console.log('Using cached contracts')
        return cachedContracts
      }
    }

    console.log('Fetching contracts from blockchain...')
    
    // Get Deploy events from the factory contract where deployer is the Safe address
    const deployEvents = await publicClient.getLogs({
      address: FACTORY_ADDRESS,
      event: parseAbiItem('event Deploy(address indexed addr, bytes32 indexed salt, address indexed deployer)'),
      args: {
        deployer: safeAddress as `0x${string}`
      },
      fromBlock: 'earliest',
      toBlock: 'latest'
    })

    console.log(`Found ${deployEvents.length} deployment events`)

    // Process each deployment event to get contract metadata
    const contracts: DeployedNFTContract[] = []
    
    for (const event of deployEvents) {
      try {
        const contractAddress = event.args.addr
        if (!contractAddress) continue

        // Get transaction details for timestamp
        const transaction = await publicClient.getTransaction({
          hash: event.transactionHash
        })
        
        const block = await publicClient.getBlock({
          blockHash: transaction.blockHash
        })

        // Get contract metadata
        const contractMetadata = await getContractMetadata(contractAddress)
        
        if (contractMetadata) {
          const contract: DeployedNFTContract = {
            address: contractAddress,
            name: contractMetadata.name,
            symbol: contractMetadata.symbol,
            baseURI: contractMetadata.baseURI,
            deployedAt: new Date(Number(block.timestamp) * 1000).toISOString(),
            transactionHash: event.transactionHash
          }
          
          contracts.push(contract)
          
          // Cache the contract locally
          saveDeployedContract(safeAddress, contract)
        }
      } catch (error) {
        console.error('Error processing deployment event:', error)
      }
    }

    console.log(`Discovered ${contracts.length} contracts`)
    return contracts

  } catch (error) {
    console.error('Error discovering contracts from blockchain:', error)
    
    // Fallback to local storage
    console.log('Falling back to local storage')
    return getDeployedContracts(safeAddress)
  }
}

/**
 * Get contract metadata (name, symbol, baseURI) from a deployed ERC721 contract
 */
async function getContractMetadata(contractAddress: `0x${string}`) {
  try {
    const contract = getContract({
      address: contractAddress,
      abi: ERC721_ABI,
      client: publicClient
    })

    const [name, symbol] = await Promise.all([
      contract.read.name(),
      contract.read.symbol()
    ])

    // Try to get baseURI from tokenURI(0) if a token exists
    let baseURI = ''
    try {
      const tokenURI = await contract.read.tokenURI([0n])
      // Extract base URI by removing token ID and file extension
      baseURI = tokenURI.replace(/\/0(\.json)?$/, '/')
    } catch {
      // Token 0 doesn't exist yet, that's fine
      baseURI = 'https://gateway.pinata.cloud/ipfs/'
    }

    return {
      name: name as string,
      symbol: symbol as string,
      baseURI
    }
  } catch (error) {
    console.error('Error getting contract metadata:', error)
    return null
  }
}

/**
 * Refresh contracts from blockchain and update cache
 */
export async function refreshContractsFromBlockchain(safeAddress: string): Promise<DeployedNFTContract[]> {
  return discoverDeployedContracts(safeAddress, false)
}

/**
 * Check if a specific contract address was deployed by the Safe
 */
export async function isContractDeployedBySafe(
  contractAddress: string,
  safeAddress: string
): Promise<boolean> {
  try {
    const deployEvents = await publicClient.getLogs({
      address: FACTORY_ADDRESS,
      event: parseAbiItem('event Deploy(address indexed addr, bytes32 indexed salt, address indexed deployer)'),
      args: {
        addr: contractAddress as `0x${string}`,
        deployer: safeAddress as `0x${string}`
      },
      fromBlock: 'earliest',
      toBlock: 'latest'
    })

    return deployEvents.length > 0
  } catch (error) {
    console.error('Error checking contract deployment:', error)
    return false
  }
}
