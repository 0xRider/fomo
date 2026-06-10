import { parseAbi } from 'viem'

export const FOMO_EVENTS_ABI = parseAbi([
  'event Buy(address indexed buyer, uint256 indexed roundId, uint256 numKeys, uint256 cost, uint256 newEndTime)',
  'event RoundEnded(uint256 indexed roundId, address winner, uint256 payout, uint256 dividendPool)',
])
