import { PinataSDK } from "pinata"
import { env } from '../env'

const pinata = new PinataSDK({
  pinataJwt: env.PINATA_JWT,
  pinataGateway: env.PINATA_API_URL,
})

export interface NFTMetadata {
  name: string
  description: string
  image: string
  attributes?: Array<{
    trait_type: string
    value: string | number
  }>
}

export interface PinataUploadResult {
  imageCID: string
  metadataHash: string
  baseURI: string
}

/**
 * Upload an image file to Pinata IPFS
 */
export async function uploadImageToPinata(file: File): Promise<string> {
  try {
    const upload = await pinata.upload.public.file(file)
    return upload.cid
  } catch (error) {
    throw new Error(`Failed to upload image: ${error}`)
  }
}

/**
 * Upload JSON metadata to Pinata IPFS
 */
export async function uploadMetadataToPinata(metadata: NFTMetadata): Promise<string> {
  try {
    const metadataFile = new File(
      [JSON.stringify(metadata, null, 2)], 
      `${metadata.name}-metadata.json`, 
      { type: "application/json" }
    )
    
    const upload = await pinata.upload.public.file(metadataFile)
    return upload.cid
  } catch (error) {
    throw new Error(`Failed to upload metadata: ${error}`)
  }
}

/**
 * Complete NFT upload flow: image + metadata
 */
export async function uploadNFTToPinata(
  imageFile: File,
  name: string,
  description: string,
  attributes?: Array<{ trait_type: string; value: string | number }>
): Promise<PinataUploadResult> {
  // 1. Upload image
  const imageCID = await uploadImageToPinata(imageFile)
  const imageUrl = await pinata.gateways.public.convert(imageCID)

  // 2. Create and upload metadata
  const metadata: NFTMetadata = {
    name,
    description,
    image: imageUrl,
    attributes
  }

  const metadataHash = await uploadMetadataToPinata(metadata)
  
  // 3. Convert metadata hash to gateway URL for baseURI
  const baseURI = await pinata.gateways.public.convert(metadataHash)

  return {
    imageCID,
    metadataHash,
    baseURI
  }
}

/**
 * Validate image file
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  const maxSize = 10 * 1024 * 1024 // 10MB
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: 'Please upload a valid image file (JPEG, PNG, GIF, or WebP)'
    }
  }

  if (file.size > maxSize) {
    return {
      valid: false,
      error: 'Image file must be smaller than 10MB'
    }
  }

  return { valid: true }
}
