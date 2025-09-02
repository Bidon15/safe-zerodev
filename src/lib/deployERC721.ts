import { type PasskeyArgType } from '@safe-global/protocol-kit'
import { Safe4337Pack } from '@safe-global/relay-kit'
import { encodeFunctionData, encodeAbiParameters, parseAbiParameters, keccak256, concat, getContractAddress } from 'viem'
import { env } from '../env' 
import { BUNDLER_URL, RPC_URL } from './constants'
import { executeTransaction } from './hybrid-safe-zerodev'

// Import compiled contract artifacts
import Simple721Artifact from '../../contracts/out/ERC721.sol/Simple721.json'

// Use env variable for factory contract
const FACTORY_ADDRESS = env.NEXT_PUBLIC_FACTORY_CONTRACT


// Extract bytecode and ABI from compiled artifacts
const SIMPLE721_BYTECODE = Simple721Artifact.bytecode.object as `0x${string}`
const SIMPLE721_ABI = Simple721Artifact.abi

export interface ERC721DeploymentParams {
  name: string
  symbol: string
  baseURI: string
  salt?: string // Optional salt for deterministic address
}

/**
 * Deploy an ERC-721 contract using Safe passkey account and Create2Factory
 * @param passkey - Passkey signer
 * @param safeAddress - Safe account address (will be the owner of the NFT contract)
 * @param params - Deployment parameters
 * @returns Promise<{ contractAddress: string, transactionHash: string }>
 */
export const deployERC721Contract = async (
  passkey: PasskeyArgType,
  safeAddress: string,
  params: ERC721DeploymentParams
): Promise<{ contractAddress: string, transactionHash: string }> => {
  try {
    // 1) Encode constructor parameters for Simple721
    const constructorParams = encodeAbiParameters(
      parseAbiParameters('string name, string symbol, string baseURI, address initialOwner'),
      [params.name, params.symbol, params.baseURI, safeAddress as `0x${string}`]
    )

    // 2) Create deployment bytecode (bytecode + constructor params)
    const deploymentBytecode = concat([SIMPLE721_BYTECODE, constructorParams])

    // 3) Generate salt for deterministic deployment
    const salt = params.salt ? params.salt : keccak256(concat([
      safeAddress as `0x${string}`,
      params.name as `0x${string}`,
      params.symbol as `0x${string}`
    ]))

    // 4) Encode the deploy function call to Create2Factory
    const deployCallData = encodeFunctionData({
      abi: [{
        name: 'deploy',
        type: 'function',
        inputs: [
          { name: 'amount', type: 'uint256' },
          { name: 'salt', type: 'bytes32' },
          { name: 'bytecode', type: 'bytes' }
        ],
        outputs: [{ name: '', type: 'address' }]
      }],
      functionName: 'deploy',
      args: [BigInt(0), salt, deploymentBytecode]
    })

    // 5) Execute with Safe SDK (user pays gas)
    const userOpHash = await executeTransaction(passkey, {
      to: FACTORY_ADDRESS,
      data: deployCallData,
      value: '0'
    })

    // 6) Calculate the deterministic address using viem's getContractAddress
    const contractAddress = getContractAddress({
      bytecode: deploymentBytecode,
      from: FACTORY_ADDRESS as `0x${string}`,
      opcode: 'CREATE2',
      salt: salt as `0x${string}`
    })

    return {
      contractAddress,
      transactionHash: userOpHash
    }
  } catch (error: any) {
    console.error('Deployment error:', error)
    
    // Handle specific passkey/WebAuthn errors
    if (error.message?.includes('challenge not found') || 
        error.message?.includes('client data') ||
        error.name === 'NotAllowedError') {
      throw new Error('Authentication failed. Please ensure you complete the passkey authentication in NordPass when prompted, then try again.')
    }
    
    throw new Error(`Contract deployment failed: ${error.message || 'Unknown error'}`)
  }
}

/**
 * Generate a cryptographically secure random salt
 */
function generateSalt(name: string, symbol: string, owner: string): string {
  // Create a deterministic seed from deployment parameters
  const seedInput = `${name}-${symbol}-${owner}`
  const seedHash = keccak256(Buffer.from(seedInput))
  
  // Generate cryptographically secure random bytes
  const randomBytes = crypto.getRandomValues(new Uint8Array(32))
  
  // Combine seed hash with random bytes for final salt
  const combinedBytes = new Uint8Array(64)
  combinedBytes.set(new Uint8Array(seedHash.slice(2).match(/.{2}/g)!.map(byte => parseInt(byte, 16))))
  combinedBytes.set(randomBytes, 32)
  
  return keccak256(combinedBytes)
}

/**
 * Mint an NFT from a deployed ERC-721 contract
 * @param passkey - Passkey signer
 * @param contractAddress - Address of the deployed ERC-721 contract
 * @param toAddress - Address to mint the NFT to
 * @returns Promise<string> - Transaction hash
 */
export const mintNFTFromContract = async (
  passkey: PasskeyArgType,
  contractAddress: string,
  toAddress: string
): Promise<string> => {
  // 1) Initialize Safe4337Pack
  const safe4337Pack = await Safe4337Pack.init({
    provider: RPC_URL,
    signer: passkey,
    bundlerUrl: BUNDLER_URL,
    options: {
      owners: [],
      threshold: 1
    }
  })

  // 2) Encode mint function call using the imported ABI
  const mintCallData = encodeFunctionData({
    abi: SIMPLE721_ABI,
    functionName: 'mint',
    args: [toAddress as `0x${string}`]
  })

  // 3) Create SafeOperation
  const mintTransaction = {
    to: contractAddress,
    data: mintCallData,
    value: '0'
  }

  const safeOperation = await safe4337Pack.createTransaction({
    transactions: [mintTransaction]
  })

  // 4) Sign and execute SafeOperation
  const signedSafeOperation = await safe4337Pack.signSafeOperation(safeOperation)
  const userOpHash = await safe4337Pack.executeTransaction({
    executable: signedSafeOperation
  })

  return userOpHash
}

/**
 * Get contract info for display purposes
 */
export const getContractInfo = () => ({
  bytecode: SIMPLE721_BYTECODE,
  abi: SIMPLE721_ABI,
  factoryAddress: FACTORY_ADDRESS
})
