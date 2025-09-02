import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PhotoIcon from '@mui/icons-material/Photo'
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch'
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet'
import CloudUploadIcon from '@mui/icons-material/CloudUpload'
import {
  Button,
  CircularProgress,
  Link,
  Paper,
  Stack,
  Tooltip,
  Typography,
  TextField,
  Alert,
  Chip,
  Box,
  styled
} from '@mui/material'
import type { PasskeyArgType } from '@safe-global/protocol-kit'
import { Safe4337Pack } from '@safe-global/relay-kit'
import Image from 'next/image'
import { useCallback, useEffect, useState } from 'react'
import { formatEther } from 'viem'
import { BUNDLER_URL, CHAIN_NAME, RPC_URL } from '../../lib/constants'
import { mintNFT } from '../../lib/mintnft'
import { deployERC721Contract, type ERC721DeploymentParams } from '../../lib/deployERC721'
import { uploadNFTToPinata, validateImageFile } from '../../lib/pinata-client'
import { saveDeployedContract, type DeployedNFTContract } from '../../lib/deployed-contracts'
import DeployedNFTContracts from './DeployedNFTContracts'
import SafeLogo from 'public/safeLogo.png'

const VisuallyHiddenInput = styled('input')({
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  height: 1,
  overflow: 'hidden',
  position: 'absolute',
  bottom: 0,
  left: 0,
  whiteSpace: 'nowrap',
  width: 1,
})

type props = {
  passkey: PasskeyArgType
}

function SafeAccountDetails({ passkey }: props) {
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [safeAddress, setSafeAddress] = useState<string>()
  const [isSafeDeployed, setIsSafeDeployed] = useState<boolean>()
  const [balance, setBalance] = useState<string>('0')
  const [userOp, setUserOp] = useState<string>()
  const [deployedContract, setDeployedContract] = useState<string>()
  const [isDeploying, setIsDeploying] = useState<boolean>(false)
  const [isMinting, setIsMinting] = useState<boolean>(false)
  const [isUploading, setIsUploading] = useState<boolean>(false)
  
  // NFT deployment form state
  const [nftName, setNftName] = useState<string>('')
  const [nftSymbol, setNftSymbol] = useState<string>('')
  const [nftDescription, setNftDescription] = useState<string>('')
  const [uploadedImage, setUploadedImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string>('')
  const [uploadError, setUploadError] = useState<string>('')
  const [generatedBaseURI, setGeneratedBaseURI] = useState<string>('')
  const [contractsRefreshKey, setContractsRefreshKey] = useState<number>(0)

  const showSafeInfo = useCallback(async () => {
    setIsLoading(true)

    const safe4337Pack = await Safe4337Pack.init({
      provider: RPC_URL,
      signer: passkey,
      bundlerUrl: BUNDLER_URL,
      options: {
        owners: [],
        threshold: 1
      }
    })

    const safeAddress = await safe4337Pack.protocolKit.getAddress()
    const isSafeDeployed = await safe4337Pack.protocolKit.isSafeDeployed()
    
    // Get balance
    try {
      const balanceWei = await safe4337Pack.protocolKit.getBalance()
      setBalance(formatEther(BigInt(balanceWei)))
    } catch (error) {
      console.error('Error fetching balance:', error)
      setBalance('0')
    }

    setSafeAddress(safeAddress)
    setIsSafeDeployed(isSafeDeployed)
    setIsLoading(false)
  }, [passkey])

  useEffect(() => {
    showSafeInfo()
  }, [showSafeInfo])

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploadError('')
    
    const validation = await validateImageFile(file)
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid file')
      return
    }

    setUploadedImage(file)
    
    // Create preview
    const reader = new FileReader()
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string)
    }
    reader.readAsDataURL(file)
  }

  async function handleUploadToPinata() {
    if (!uploadedImage || !nftName || !nftDescription) return
    
    setIsUploading(true)
    setUploadError('')
    
    try {
      const result = await uploadNFTToPinata(
        uploadedImage,
        nftName,
        nftDescription
      )
      
      setGeneratedBaseURI(result.baseURI)
    } catch (error) {
      console.error('Error uploading to Pinata:', error)
      setUploadError('Failed to upload to IPFS. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  async function handleDeployNFT() {
    if (!safeAddress || !nftName || !nftSymbol || !generatedBaseURI) return
    
    setIsDeploying(true)
    
    try {
      const deploymentParams: ERC721DeploymentParams = {
        name: nftName,
        symbol: nftSymbol,
        baseURI: generatedBaseURI
      }
      
      const deployment = await deployERC721Contract(passkey, safeAddress, deploymentParams)
      
      // Save the deployed contract to local storage
      const contractData: DeployedNFTContract = {
        address: deployment.contractAddress,
        name: nftName,
        symbol: nftSymbol,
        baseURI: generatedBaseURI,
        deployedAt: new Date().toISOString(),
        transactionHash: deployment.transactionHash
      }
      saveDeployedContract(safeAddress, contractData)
      
      setDeployedContract(deployment.contractAddress)
      setUserOp(deployment.transactionHash)
      setIsSafeDeployed(true)
      setContractsRefreshKey(prev => prev + 1)
      
      // Reset form after successful deployment
      setNftName('')
      setNftSymbol('')
      setNftDescription('')
      setUploadedImage(null)
      setImagePreview('')
      setGeneratedBaseURI('')
    } catch (error) {
      console.error('Error deploying NFT contract:', error)
    } finally {
      setIsDeploying(false)
    }
  }

  async function handleMintNFT() {
    if (!deployedContract || !safeAddress) return
    
    setIsMinting(true)

    try {
      const userOp = await mintNFT(passkey, deployedContract, safeAddress)
      setUserOp(userOp)
    } catch (error) {
      console.error('Error minting NFT:', error)
    } finally {
      setIsMinting(false)
    }
  }

  const safeLink = `https://app.safe.global/home?safe=sep:${safeAddress}`
  const jiffscanLink = `https://jiffyscan.xyz/userOpHash/${userOp}?network=${CHAIN_NAME}`
  const hasBalance = parseFloat(balance) > 0
  const canUploadToPinata = uploadedImage && nftName && nftDescription
  const canDeployNFT = hasBalance && nftName && nftSymbol && generatedBaseURI
  const canMintNFT = deployedContract && hasBalance

  return (
    <Paper sx={{ margin: '32px auto 0', minWidth: '320px', maxWidth: '600px' }}>
      <Stack padding={4} alignItems={'center'} spacing={3}>
        <Typography textAlign={'center'} variant="h1" color={'primary'}>
          Your Safe Account
        </Typography>

        {isLoading || !safeAddress ? (
          <CircularProgress sx={{ margin: '24px 0' }} />
        ) : (
          <>
            {/* Safe Address */}
            <Typography textAlign={'center'}>
              <Link
                href={safeLink}
                target="_blank"
                underline="hover"
                color="text"
              >
                <Tooltip title={safeAddress}>
                  <Stack
                    component={'span'}
                    padding={2}
                    direction={'row'}
                    alignItems={'center'}
                  >
                    <Image
                      width={32}
                      src={SafeLogo}
                      alt={'safe account logo'}
                    />
                    <span style={{ margin: '0 8px' }}>
                      {splitAddress(safeAddress)}
                    </span>
                    <OpenInNewIcon />
                  </Stack>
                </Tooltip>
              </Link>
            </Typography>

            {/* Balance Display */}
            <Stack direction="row" alignItems="center" spacing={1}>
              <AccountBalanceWalletIcon color="primary" />
              <Typography variant="h6">
                Balance: {parseFloat(balance).toFixed(4)} ETH
              </Typography>
              {!hasBalance && (
                <Chip 
                  label="Top up needed" 
                  color="warning" 
                  size="small"
                />
              )}
            </Stack>

            {!hasBalance && (
              <Alert severity="info" sx={{ width: '100%' }}>
                Please top up your Safe account with some ETH to deploy contracts and mint NFTs.
                <br />
                <Link href={safeLink} target="_blank" underline="hover">
                  Add funds via Safe App →
                </Link>
              </Alert>
            )}

            {!isSafeDeployed && <PendingDeploymentLabel />}

            {/* NFT Creation Section */}
            {!deployedContract && (
              <Stack spacing={3} sx={{ width: '100%' }}>
                <Typography variant="h6" textAlign="center">
                  Create Your NFT Collection
                </Typography>
                
                {/* Image Upload */}
                <Box>
                  <Typography variant="subtitle1" gutterBottom>
                    Upload NFT Image
                  </Typography>
                  
                  <Button
                    component="label"
                    variant="outlined"
                    startIcon={<CloudUploadIcon />}
                    sx={{ mb: 2, width: '100%' }}
                  >
                    Choose Image File
                    <VisuallyHiddenInput
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                    />
                  </Button>
                  
                  {imagePreview && (
                    <Box sx={{ textAlign: 'center', mb: 2 }}>
                      <img
                        src={imagePreview}
                        alt="NFT Preview"
                        style={{
                          maxWidth: '200px',
                          maxHeight: '200px',
                          borderRadius: '8px',
                          border: '1px solid #ddd'
                        }}
                      />
                    </Box>
                  )}
                  
                  {uploadError && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                      {uploadError}
                    </Alert>
                  )}
                </Box>

                <TextField
                  label="Collection Name"
                  value={nftName}
                  onChange={(e) => setNftName(e.target.value)}
                  placeholder="My Awesome NFTs"
                  fullWidth
                />
                
                <TextField
                  label="Symbol"
                  value={nftSymbol}
                  onChange={(e) => setNftSymbol(e.target.value)}
                  placeholder="MAMO"
                  fullWidth
                />
                
                <TextField
                  label="Description"
                  value={nftDescription}
                  onChange={(e) => setNftDescription(e.target.value)}
                  placeholder="A unique digital collectible..."
                  multiline
                  rows={3}
                  fullWidth
                />

                {/* Upload to IPFS Button */}
                {!generatedBaseURI && (
                  <Button
                    onClick={handleUploadToPinata}
                    startIcon={<CloudUploadIcon />}
                    variant="outlined"
                    disabled={!canUploadToPinata || isUploading}
                    sx={{ margin: '16px 0' }}
                  >
                    {isUploading ? 'Uploading to IPFS...' : 'Upload to IPFS'}
                  </Button>
                )}

                {/* Show generated baseURI */}
                {generatedBaseURI && (
                  <Alert severity="success" sx={{ width: '100%' }}>
                    ✅ Uploaded to IPFS! Metadata available at: {generatedBaseURI}
                  </Alert>
                )}

                {/* Deploy Contract Button */}
                <Button
                  onClick={handleDeployNFT}
                  startIcon={<RocketLaunchIcon />}
                  variant="contained"
                  disabled={!canDeployNFT || isDeploying}
                  sx={{ margin: '16px 0' }}
                >
                  {isDeploying ? 'Deploying...' : 'Deploy NFT Contract'}
                </Button>
              </Stack>
            )}

            {/* Show deployed contracts */}
            <DeployedNFTContracts
              key={contractsRefreshKey}
              passkey={passkey}
              safeAddress={safeAddress}
              hasBalance={hasBalance}
              onMintSuccess={(userOpHash) => setUserOp(userOpHash)}
              onContractsChange={() => setContractsRefreshKey(prev => prev + 1)}
            />
            
            {/* Deployed Contract Info - Show latest deployment */}
            {deployedContract && (
              <Alert severity="success" sx={{ width: '100%', mt: 2 }}>
                ✅ New NFT Contract deployed at: {splitAddress(deployedContract)}
              </Alert>
            )}

            {userOp && (
              <Typography textAlign={'center'}>
                <Link
                  href={jiffscanLink}
                  target="_blank"
                  underline="hover"
                  color="text"
                >
                  <Stack
                    component={'span'}
                    padding={2}
                    direction={'row'}
                    alignItems={'center'}
                  >
                    View Transaction
                    <OpenInNewIcon />
                  </Stack>
                </Link>
              </Typography>
            )}
          </>
        )}
      </Stack>
    </Paper>
  )
}

export default SafeAccountDetails

const DEFAULT_CHAR_DISPLAYED = 6

function splitAddress(
  address: string,
  charDisplayed: number = DEFAULT_CHAR_DISPLAYED
): string {
  const firstPart = address.slice(0, charDisplayed)
  const lastPart = address.slice(address.length - charDisplayed)

  return `${firstPart}...${lastPart}`
}

function PendingDeploymentLabel() {
  return (
    <div style={{ margin: '12px auto' }}>
      <span
        style={{
          marginRight: '8px',
          borderRadius: '4px',
          padding: '4px 12px',
          border: '1px solid rgb(255, 255, 255)',
          whiteSpace: 'nowrap',
          backgroundColor: 'rgb(240, 185, 11)',
          color: 'rgb(0, 20, 40)'
        }}
      >
        Deployment pending
      </span>
    </div>
  )
}
