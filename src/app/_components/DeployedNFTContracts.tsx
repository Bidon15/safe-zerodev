import PhotoIcon from '@mui/icons-material/Photo'
import DeleteIcon from '@mui/icons-material/Delete'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import RefreshIcon from '@mui/icons-material/Refresh'
import {
  Button,
  Card,
  CardContent,
  CardActions,
  Typography,
  Stack,
  Chip,
  IconButton,
  Tooltip,
  Link,
  Box,
  CircularProgress
} from '@mui/material'
import type { PasskeyArgType } from '@safe-global/protocol-kit'
import { useState, useEffect } from 'react'
import { mintNFT } from '../../lib/mintnft'
import { 
  type DeployedNFTContract, 
  removeDeployedContract 
} from '../../lib/deployed-contracts'
import { discoverDeployedContracts, refreshContractsFromBlockchain } from '../../lib/contract-discovery'
import { CHAIN_NAME } from '../../lib/constants'

interface DeployedNFTContractsProps {
  passkey: PasskeyArgType
  safeAddress: string
  hasBalance: boolean
  onMintSuccess: (userOpHash: string) => void
  onContractsChange: () => void
}

export default function DeployedNFTContracts({ 
  passkey, 
  safeAddress, 
  hasBalance, 
  onMintSuccess,
  onContractsChange 
}: DeployedNFTContractsProps) {
  const [mintingStates, setMintingStates] = useState<Record<string, boolean>>({})
  const [contracts, setContracts] = useState<DeployedNFTContract[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)

  // Load contracts on component mount
  useEffect(() => {
    loadContracts()
  }, [safeAddress])

  const loadContracts = async (useCache: boolean = true) => {
    try {
      setIsLoading(true)
      const discoveredContracts = await discoverDeployedContracts(safeAddress, useCache)
      setContracts(discoveredContracts)
    } catch (error) {
      console.error('Error loading contracts:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleRefreshFromBlockchain = async () => {
    setIsRefreshing(true)
    try {
      const refreshedContracts = await refreshContractsFromBlockchain(safeAddress)
      setContracts(refreshedContracts)
      onContractsChange()
    } catch (error) {
      console.error('Error refreshing contracts:', error)
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleMintNFT = async (contractAddress: string) => {
    if (!hasBalance) return
    
    setMintingStates(prev => ({ ...prev, [contractAddress]: true }))

    try {
      const userOpHash = await mintNFT(passkey, contractAddress, safeAddress)
      onMintSuccess(userOpHash)
    } catch (error) {
      console.error('Error minting NFT:', error)
    } finally {
      setMintingStates(prev => ({ ...prev, [contractAddress]: false }))
    }
  }

  const handleRemoveContract = (contractAddress: string) => {
    if (confirm('Are you sure you want to remove this contract from your list?')) {
      removeDeployedContract(safeAddress, contractAddress)
      setContracts(prev => prev.filter(c => c.address !== contractAddress))
      onContractsChange()
    }
  }

  const splitAddress = (address: string): string => {
    const firstPart = address.slice(0, 6)
    const lastPart = address.slice(address.length - 6)
    return `${firstPart}...${lastPart}`
  }

  const getExplorerLink = (address: string) => {
    // Arbitrum Sepolia explorer
    return `https://sepolia.arbiscan.io/address/${address}`
  }

  if (isLoading) {
    return (
      <Box sx={{ width: '100%', mt: 4, textAlign: 'center' }}>
        <CircularProgress />
        <Typography variant="body2" sx={{ mt: 1 }}>Loading your NFT collections...</Typography>
      </Box>
    )
  }

  if (contracts.length === 0) {
    return null
  }

  return (
    <Box sx={{ width: '100%', mt: 4 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h6">
          Your NFT Collections ({contracts.length})
        </Typography>
        <Tooltip title="Refresh from blockchain">
          <IconButton 
            onClick={handleRefreshFromBlockchain}
            disabled={isRefreshing}
            size="small"
          >
            {isRefreshing ? <CircularProgress size={20} /> : <RefreshIcon />}
          </IconButton>
        </Tooltip>
      </Stack>
      
      <Stack spacing={2}>
        {contracts.map((contract: DeployedNFTContract) => (
          <Card key={contract.address} variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography variant="h6" component="div">
                    {contract.name}
                  </Typography>
                  <Chip 
                    label={contract.symbol} 
                    size="small" 
                    variant="outlined"
                    sx={{ mb: 1 }}
                  />
                  <Typography variant="body2" color="text.secondary">
                    <Link 
                      href={getExplorerLink(contract.address)} 
                      target="_blank" 
                      underline="hover"
                      sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                    >
                      {splitAddress(contract.address)}
                      <OpenInNewIcon fontSize="small" />
                    </Link>
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Deployed: {new Date(contract.deployedAt).toLocaleDateString()}
                  </Typography>
                </Box>
                
                <Tooltip title="Remove from list">
                  <IconButton 
                    size="small" 
                    onClick={() => handleRemoveContract(contract.address)}
                    color="error"
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </CardContent>
            
            <CardActions>
              <Button
                onClick={() => handleMintNFT(contract.address)}
                startIcon={<PhotoIcon />}
                variant="contained"
                size="small"
                disabled={!hasBalance || mintingStates[contract.address]}
                fullWidth
              >
                {mintingStates[contract.address] ? 'Minting...' : 'Mint NFT'}
              </Button>
            </CardActions>
          </Card>
        ))}
      </Stack>
    </Box>
  )
}
