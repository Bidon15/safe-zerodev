import { z } from "zod";
import { PinataSDK } from "pinata";
import { env } from "~/env";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

const pinata = new PinataSDK({
  pinataJwt: env.PINATA_JWT,
  pinataGateway: env.PINATA_API_URL,
});

export const nftRouter = createTRPCRouter({
  uploadToPinata: publicProcedure
    .input(z.object({
      imageBase64: z.string(),
      fileName: z.string(),
      name: z.string().min(1),
      description: z.string().min(1),
    }))
    .mutation(async ({ input }) => {
      try {
        // Convert base64 to File
        const buffer = Buffer.from(input.imageBase64, 'base64');
        const imageFile = new File([buffer], input.fileName, {
          type: getImageMimeType(input.fileName)
        });

        // 1. Upload image
        const imageUpload = await pinata.upload.public.file(imageFile);
        const imageCID = imageUpload.cid;
        const imageUrl = await pinata.gateways.public.convert(imageCID);

        // 2. Create and upload metadata
        const metadata = {
          name: input.name,
          description: input.description,
          image: imageUrl,
        };

        const metadataFile = new File(
          [JSON.stringify(metadata, null, 2)], 
          `${input.name}-metadata.json`, 
          { type: "application/json" }
        );
        
        const metadataUpload = await pinata.upload.public.file(metadataFile);
        const metadataHash = metadataUpload.cid;
        const baseURI = await pinata.gateways.public.convert(metadataHash);

        return {
          success: true,
          data: {
            imageCID,
            metadataHash,
            baseURI
          }
        };

      } catch (error) {
        console.error('Upload error:', error);
        throw new Error('Failed to upload to IPFS');
      }
    }),

  validateImage: publicProcedure
    .input(z.object({
      fileName: z.string(),
      fileSize: z.number(),
    }))
    .query(({ input }) => {
      const maxSize = 10 * 1024 * 1024; // 10MB
      const allowedTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
      const extension = input.fileName.split('.').pop()?.toLowerCase();

      if (!extension || !allowedTypes.includes(extension)) {
        return {
          valid: false,
          error: 'Please upload a valid image file (JPEG, PNG, GIF, or WebP)'
        };
      }

      if (input.fileSize > maxSize) {
        return {
          valid: false,
          error: 'Image file must be smaller than 10MB'
        };
      }

      return { valid: true };
    }),
});

function getImageMimeType(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp'
  };
  return mimeTypes[extension || ''] || 'image/jpeg';
}
