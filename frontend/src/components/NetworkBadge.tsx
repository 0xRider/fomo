import { useAccount } from 'wagmi'
import { EXPECTED_CHAIN_ID, CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'
import { getChainMeta } from '../wagmi'

export function NetworkBadge() {
  const { isConnected, chainId: walletChainId } = useAccount()
  const meta = getChainMeta(EXPECTED_CHAIN_ID)
  const isWrongNetwork = isConnected && walletChainId !== EXPECTED_CHAIN_ID
  const contractShort = CONTRACT_ADDRESS
    ? `${CONTRACT_ADDRESS.slice(0, 6)}…${CONTRACT_ADDRESS.slice(-4)}`
    : 'not-set'

  const contractHref =
    CONTRACT_ADDRESS && meta.explorer
      ? `${meta.explorer}/address/${CONTRACT_ADDRESS}`
      : undefined

  return (
    <div className={`network-badge ${isWrongNetwork ? 'is-wrong' : ''}`}>
      <span className={`network-pill chain-${EXPECTED_CHAIN_ID}`}>
        <span className="network-dot" aria-hidden="true" />
        {meta.short}
      </span>
      <span className="network-name">{meta.name}</span>
      {CONTRACT_ADDRESS && (
        <>
          <span className="network-sep" aria-hidden="true">·</span>
          {contractHref ? (
            <a className="network-contract" href={contractHref} target="_blank" rel="noreferrer noopener">
              {contractShort}
            </a>
          ) : (
            <span className="network-contract">{contractShort}</span>
          )}
        </>
      )}
      {meta.faucet && (
        <>
          <span className="network-sep" aria-hidden="true">·</span>
          <a className="network-faucet" href={meta.faucet} target="_blank" rel="noreferrer noopener">
            faucet
          </a>
        </>
      )}
    </div>
  )
}
