export interface PinataUploadResult {
  imageCID: string
  metadataHash: string
  baseURI: string
}

/**
 * Client-side function to upload NFT to Pinata via tRPC API
 */
export async function uploadNFTToPinata(
  imageFile: File,
  name: string,
  description: string
): Promise<PinataUploadResult> {
  // Convert file to base64
  const imageBase64 = await fileToBase64(imageFile);
  
  const response = await fetch('/api/trpc/nft.uploadToPinata?batch=1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      0: {
        json: {
          imageBase64,
          fileName: imageFile.name,
          name,
          description
        }
      }
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to upload to IPFS');
  }

  const result = await response.json();
  console.log('Upload response:', result);
  
  // The actual upload result is in result[0].result.data.json
  const uploadData = result[0]?.result?.data?.json;
  
  if (!uploadData?.success) {
    throw new Error('Failed to upload to IPFS');
  }

  return uploadData.data;
}

/**
 * Validate image file via tRPC API
 */
export async function validateImageFile(file: File): Promise<{ valid: boolean; error?: string }> {
  const input = {
    0: {
      json: {
        fileName: file.name,
        fileSize: file.size
      }
    }
  };

  const params = new URLSearchParams({
    batch: '1',
    input: JSON.stringify(input)
  });

  const response = await fetch(`/api/trpc/nft.validateImage?${params}`, {
    method: 'GET',
  });

  if (!response.ok) {
    return { valid: false, error: 'Validation request failed' };
  }

  const result = await response.json();
  console.log('Validation response:', result);
  
  // The actual validation result is in result[0].result.data.json
  const validationData = result[0]?.result?.data?.json;
  return validationData || { valid: false, error: 'Invalid response' };
}

/**
 * Convert File to base64 string
 */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data:image/jpeg;base64, prefix
      const base64 = result.split(',')[1];
      if (!base64) {
        reject(new Error('Invalid file format: could not extract base64 data'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
