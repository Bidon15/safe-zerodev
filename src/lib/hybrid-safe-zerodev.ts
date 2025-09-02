import { type PasskeyArgType } from '@safe-global/protocol-kit'
import { Safe4337Pack } from '@safe-global/relay-kit'
import { type Hex } from 'viem'
import { BUNDLER_URL, RPC_URL } from './constants'

/**
 * Helper to get Safe account address from passkey
 */
function getSafeAddressFromPasskey(passkey: PasskeyArgType): Hex {
  // This would need proper implementation based on Safe's address derivation
  // For now, using a placeholder
  return `0x${passkey.rawId.slice(0, 40)}` as Hex
}

/**
 * Execute transaction using Safe SDK (user pays gas)
 */
export async function executeWithSafe(
  passkey: PasskeyArgType,
  transactionData: {
    to: string
    data: Hex
    value: string
  }
): Promise<string> {
  // Initialize Safe4337Pack without paymaster
  const safe4337Pack = await Safe4337Pack.init({
    provider: RPC_URL,
    signer: passkey,
    bundlerUrl: BUNDLER_URL,
    options: {
      owners: [getSafeAddressFromPasskey(passkey)],
      threshold: 1
    }
  })

  // Create Safe transaction
  const safeTransaction = {
    to: transactionData.to,
    data: transactionData.data,
    value: transactionData.value
  }

  // Create SafeOperation
  const safeOperation = await safe4337Pack.createTransaction({
    transactions: [safeTransaction]
  })

  // Sign the SafeOperation with passkey
  const signedSafeOperation = await safe4337Pack.signSafeOperation(safeOperation)
  
  // Execute directly through Safe SDK (user pays gas)
  const userOperationHash = await safe4337Pack.executeTransaction({
    executable: signedSafeOperation
  })

  return userOperationHash
}

// Export the Safe-only function as the main execution method
export const executeTransaction = executeWithSafe
