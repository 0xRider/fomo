import { useAccount, useConnect, useDisconnect } from 'wagmi'
import { useMiniAppContext } from '../providers/MiniAppProvider'
import { WalletIcon, UserIcon } from './Icons'

export function ConnectButton() {
  const { address, isConnected } = useAccount()
  const { connect, connectors, isPending } = useConnect()
  const { disconnect } = useDisconnect()
  const { isInMiniApp, user, viewProfile } = useMiniAppContext()

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  // When in mini app, show Farcaster user info
  if (isInMiniApp && user) {
    return (
      <div className="connect-button-container">
        <button
          className="user-profile-btn"
          onClick={() => viewProfile(user.fid)}
        >
          {user.pfpUrl ? (
            <img src={user.pfpUrl} alt="" className="user-pfp" />
          ) : (
            <UserIcon size={16} />
          )}
          <span className="user-name">
            {user.displayName || user.username || `fid:${user.fid}`}
          </span>
        </button>
      </div>
    )
  }

  if (isConnected && address) {
    return (
      <div className="connect-button-container">
        <span className="connected-address">{formatAddress(address)}</span>
        <button className="disconnect-button" onClick={() => disconnect()}>
          Disconnect
        </button>
      </div>
    )
  }

  return (
    <div className="connect-button-container">
      {connectors.map((connector) => (
        <button
          key={connector.uid}
          onClick={() => connect({ connector })}
          disabled={isPending}
          className="connect-button"
        >
          {!isPending && <WalletIcon size={16} />}
          <span>{isPending ? 'Connecting...' : `Connect ${connector.name}`}</span>
        </button>
      ))}
    </div>
  )
}
