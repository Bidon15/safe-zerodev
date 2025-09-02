import { type PasskeyArgType } from '@safe-global/protocol-kit'
import { encodeFunctionData } from 'viem'
import { executeTransaction } from './hybrid-safe-zerodev'

// Import the Simple721 ABI from compiled artifacts
import Simple721Artifact from '../../contracts/out/ERC721.sol/Simple721.json'

// Extract ABI from compiled artifacts
const SIMPLE721_ABI = Simple721Artifact.abi

/**
 * Mint an NFT from a deployed ERC-721 contract.
 * @param passkey - Passkey signer
 * @param contractAddress - Address of the deployed ERC-721 contract
 * @param recipientAddress - Address to mint the NFT to
 * @returns Promise<string> - Transaction hash
 */
export const mintNFT = async (
  passkey: PasskeyArgType,
  contractAddress: string,
  recipientAddress: string
): Promise<string> => {
  // 1) Encode mint function call using the imported ABI
  const mintCallData = encodeFunctionData({
    abi: SIMPLE721_ABI,
    functionName: 'mint',
    args: [recipientAddress as `0x${string}`]
  })

  // 2) Execute with Safe SDK (user pays gas)
  const userOpHash = await executeTransaction(passkey, {
    to: contractAddress,
    data: mintCallData,
    value: '0'
  })

  return userOpHash
}
