import { type PasskeyArgType, extractPasskeyData } from '@safe-global/protocol-kit'
import { STORAGE_PASSKEY_LIST_KEY } from './constants'

/**
 * Create a passkey using WebAuthn API.
 * @returns {Promise<PasskeyArgType>} Passkey object with rawId and coordinates.
 * @throws {Error} If passkey creation fails.
 */
export async function createPasskey(): Promise<PasskeyArgType> {
  const displayName = 'Safe Owner' // This can be customized to match, for example, a user name.
  // Generate a passkey credential using WebAuthn API
  const passkeyCredential = await navigator.credentials.create({
    publicKey: {
      pubKeyCredParams: [
        {
          // ECDSA w/ SHA-256: https://datatracker.ietf.org/doc/html/rfc8152#section-8.1
          alg: -7,
          type: 'public-key'
        }
      ],
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: {
        name: 'Safe SmartAccount',
        id: window.location.hostname
      },
      user: {
        displayName,
        id: crypto.getRandomValues(new Uint8Array(32)),
        name: displayName
      },
      timeout: 120_000, // Increased timeout for password manager interaction
      attestation: 'none',
      authenticatorSelection: {
        authenticatorAttachment: 'platform', // Prefer platform authenticators
        userVerification: 'preferred', // Allow password managers to handle verification
        requireResidentKey: false
      },
      excludeCredentials: [] // Don't exclude existing credentials
    }
  })

  if (!passkeyCredential) {
    throw Error('Passkey creation failed: No credential was returned.')
  }

  const passkey = await extractPasskeyData(passkeyCredential)
  console.log('Created Passkey:', passkey)

  return passkey
}

/**
 * Store passkey in local storage.
 * @param {PasskeyArgType} passkey - Passkey object with rawId and coordinates.
 */
export function storePasskeyInLocalStorage(passkey: PasskeyArgType) {
  const passkeys = loadPasskeysFromLocalStorage()

  passkeys.push(passkey)

  localStorage.setItem(STORAGE_PASSKEY_LIST_KEY, JSON.stringify(passkeys))
}

/**
 * Load passkeys from local storage.
 * @returns {PasskeyArgType[]} List of passkeys.
 */
export function loadPasskeysFromLocalStorage(): PasskeyArgType[] {
  const passkeysStored = localStorage.getItem(STORAGE_PASSKEY_LIST_KEY)

  const passkeyIds = passkeysStored ? JSON.parse(passkeysStored) : []

  return passkeyIds
}

/**
 * Get passkey object from local storage.
 * @param {string} passkeyRawId - Raw ID of the passkey.
 * @returns {PasskeyArgType} Passkey object.
 */
export function getPasskeyFromRawId(passkeyRawId: string): PasskeyArgType {
  const passkeys = loadPasskeysFromLocalStorage()

  const passkey = passkeys.find((passkey) => passkey.rawId === passkeyRawId)!

  return passkey
}

/**
 * Test if the passkey session is active by performing a simple authentication
 * @param {PasskeyArgType} passkey - Passkey object to test
 * @returns {Promise<boolean>} - True if session is active, false otherwise
 */
export async function isPasskeySessionActive(passkey: PasskeyArgType): Promise<boolean> {
  try {
    // Create a simple challenge to test authentication
    const challenge = crypto.getRandomValues(new Uint8Array(32))
    
    console.log('Testing passkey session with domain:', window.location.hostname)
    
    // Attempt to get an assertion (this will trigger NordPass if needed)
    // Don't specify allowCredentials to let NordPass find any stored passkey
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        timeout: 10000, // Short timeout for session check
        userVerification: 'preferred'
      }
    })
    
    console.log('Passkey session check result:', assertion ? 'Active' : 'Inactive')
    return assertion !== null
  } catch (error) {
    console.log('Passkey session check failed:', error)
    return false
  }
}

/**
 * Activate passkey session by performing authentication
 * @param {PasskeyArgType} passkey - Passkey object to activate
 * @returns {Promise<void>}
 */
export async function activatePasskeySession(passkey: PasskeyArgType): Promise<void> {
  const challenge = crypto.getRandomValues(new Uint8Array(32))
  
  console.log('Activating passkey session with domain:', window.location.hostname)
  
  // Don't specify allowCredentials to let NordPass find any stored passkey
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      timeout: 60000, // Longer timeout for activation
      userVerification: 'required'
    }
  })
  
  if (!assertion) {
    throw new Error('Failed to activate passkey session')
  }
  
  console.log('Passkey session activated successfully')
}

/**
 * Sign data using WebAuthn with consistent parameters
 * @param {PasskeyArgType} passkey - Passkey object to use for signing
 * @param {Uint8Array} challenge - Challenge data to sign
 * @returns {Promise<AuthenticatorAssertionResponse>} - WebAuthn assertion
 */
export async function signWithConsistentWebAuthn(passkey: PasskeyArgType, challenge: Uint8Array): Promise<AuthenticatorAssertionResponse> {
  console.log('Signing with consistent WebAuthn parameters...')
  
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      timeout: 120_000, // Same timeout as passkey creation
      userVerification: 'preferred', // Same as passkey creation
      // Don't specify allowCredentials to let NordPass find the passkey
    }
  })
  
  if (!assertion) {
    throw new Error('WebAuthn signing failed')
  }
  
  console.log('WebAuthn signing successful')
  return (assertion as PublicKeyCredential).response as AuthenticatorAssertionResponse
}
