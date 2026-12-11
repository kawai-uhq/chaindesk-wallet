# ChainDesk

A non-custodial, multichain dashboard for EVM testnets and Solana devnet. ChainDesk connects to a
wallet you already control, reads public balances, shows receive QR codes, and prepares transfers
that are signed inside MetaMask, Phantom, or another injected wallet.

**It is not a wallet.** There is no seed-phrase field, no private-key storage, no key generation, no
`eth_sign`, no blind signing, and no token approvals. Every write is a plain native transfer or a
standard ERC-20 `transfer` on a testnet. Mainnet networks are read-only in v1.

> Educational, unaudited software. Testnet writes only. Do not use this build to move real funds.

---

## Features

- **Bring your own wallet** — injected EVM wallets (MetaMask, Rabby, Brave, Coinbase Wallet
  extension, etc.) through wagmi, and Phantom through the Solana wallet adapter.
- **Watch-only mode** — track public EVM or Solana addresses without connecting anything.
- **Unified desk** — native balances, tracked ERC-20 balances, explorer links, and a network badge
  in one responsive dashboard.
- **Receive** — address picker, QR code generated locally, copy button, faucet links on testnets.
- **Send with a real confirmation** — network, sender, full recipient, asset, amount, and estimated
  fee are shown before the wallet prompt. EVM sends wait for a receipt and update local history;
  Solana sends wait for confirmation.
- **Local activity history** — stored in `localStorage`, reconciled against the chain on demand,
  with explorer links. No backend or account.
- **Five themes** — Neon Noir, Arctic Light, Retro Terminal, Candy Pop, and Christmas. Christmas is
  the default through December 26; otherwise Neon Noir. Includes a reduced-motion-aware snowfall
  effect and theme persistence before first paint.
- **Strict-by-default deployment headers** — CSP and hardening headers for Netlify and Vercel.
- **No telemetry, analytics, cookies, or remote fonts.**

---

## Networks

| Network | Kind | Chain ID / cluster | Writes |
| --- | --- | --- | --- |
| Ethereum Sepolia | EVM testnet | `11155111` | Yes |
| Base Sepolia | EVM testnet | `84532` | Yes |
| Arbitrum Sepolia | EVM testnet | `421614` | Yes |
| Solana Devnet | Solana testnet | `devnet` | Yes |
| Ethereum | EVM mainnet | `1` | Read only |
| Base | EVM mainnet | `8453` | Read only |
| Arbitrum One | EVM mainnet | `42161` | Read only |
| Solana | Solana mainnet | `mainnet-beta` | Read only |

The send policy lives in [`src/lib/sendPolicy.ts`](src/lib/sendPolicy.ts). `MAINNET_SENDS_ENABLED` is
`false`, and the send pages call `assertSendEnabled()` immediately before asking the wallet to sign.
Do not flip that constant without a security review and a real audit.

### Testnet faucets

- Sepolia — <https://cloud.google.com/application/web3/faucet/ethereum/sepolia>
- Base Sepolia — <https://portal.cdp.coinbase.com/products/faucet>
- Arbitrum Sepolia — <https://www.alchemy.com/faucets/arbitrum-sepolia>
- Solana Devnet — <https://faucet.solana.com>

Faucets are third-party sites. ChainDesk only links to them; it never asks for a seed phrase or
private key, and neither should a faucet.

---

## Quick start

Requirements: Node.js 20+ (developed on Node 26) and npm.

```bash
npm install
npm run dev        # http://localhost:5173
```

Quality checks:

```bash
npm run typecheck  # TypeScript project build, no emit
npm test           # Vitest unit tests
npm run build      # type-check + production bundle in dist/
npm run preview    # serve the production build locally
npm run audit      # npm audit --omit=dev
```

Dependencies are pinned to exact versions (except `@solana/web3.js`, which needs the `^1.99.0`
range required by the wallet adapter) so installs are reproducible. `npm install` writes a
`package-lock.json`; commit it.

> **Android / Termux tip:** run the project from internal storage (for example `~/wallet`), not
> from shared `/sdcard` storage. Native bundler files (`rolldown`, `esbuild`) and npm's `.bin`
> symlinks are often blocked on the shared-storage FUSE mount. If symlinks are the only problem,
> `npm install --no-bin-links` gets past that, but Vite and Vitest still need a filesystem that
> allows native code to load.

### Using the app

1. Open the landing page and choose a theme, or launch the dashboard.
2. Select a network in the top bar.
3. Connect MetaMask/Phantom, or use **Watch address** to follow any public address read-only.
4. Use **Receive** for the QR code and address, or **Send** on a testnet to prepare a transfer.
5. Review the confirmation modal, then approve in your wallet.
6. Check **Activity** for the local record and an explorer link. Pending rows can be reconciled
   with **Check pending**.

The URL is hash-routed (`#/app`, `#/app/send`, …), so static hosting needs no SPA rewrite rules.

---

## Security model

ChainDesk is non-custodial by architecture:

- No seed phrase, mnemonic, password, or private-key input exists anywhere in the UI or code.
- No key generation, key derivation, encrypted keystore, or signing happens in the app. Wallets
  return a signature; ChainDesk never sees key material.
- No `eth_sign`, `personal_sign`, typed-data signing, blind signing, token approvals, swaps, or
  arbitrary contract calls. EVM writes are limited to native transfers and ERC-20 `transfer`.
- Sends are prepared only on testnets. Mainnet definitions exist for read-only balances and
  explorer links; `canSend()` returns `false` and the UI refuses to open a send flow.
- The recipient is validated before sending: EVM addresses must be `0x` + 40 hex characters and
  pass EIP-55 checksum validation when mixed-case; Solana addresses must parse as base58 public
  keys. The full address is shown on the confirmation screen.
- The confirmation dialog is explicit and includes the fee estimated from public RPC. The wallet
  shows the final fee and recipient again at signing time.
- No backend, no cookies, no telemetry. Theme, network, watchlist, tracked tokens, and send history
  live in `localStorage` under `chaindesk:` keys. Activity export contains public transaction data
  only.
- Deploy configs send a CSP that blocks inline scripts, frames, objects, and unknown form targets.
  Inline styles are allowed because the theme picker and progress UI use React `style` props.

### Threat model and honest limitations

| Risk | Mitigation / reality |
| --- | --- |
| App is compromised or serves malicious JS | Browser wallets are exposed to XSS. CSP limits script origins, but a compromised origin or malicious dependency can still request signatures. Verify the site and inspect wallet prompts. |
| Phishing / lookalike site | ChainDesk never asks for a seed phrase. Treat any site that does as hostile. Verify the URL before connecting. |
| Malicious token contract | Tracked ERC-20s are read via `name`, `symbol`, `decimals`, and `balanceOf`; sends use a standard `transfer`. A malicious token can still lie in metadata or behave badly on transfer. Track only contracts you trust. |
| Address poisoning / wrong network | Full recipient and network are shown before signing, with checksum validation. Always compare more than the first/last characters. |
| Public RPC privacy | Public endpoints can see your IP and the addresses you query. Use your own RPC endpoint if that matters. RPC responses are not trusted for signing; the wallet re-displays the transaction. |
| localStorage loss | Clearing site data removes the watchlist and activity history. On-chain balances and transactions are unaffected. Use **Export activity** for a copy. |
| Dependency supply chain | Exact pins, lockfile, `npm audit`, and a small dependency set. This is still an unaudited project; review dependencies before production use. |
| Wallet / browser extension compromise | ChainDesk cannot protect a compromised wallet. Keep extensions updated and use a dedicated browser profile or hardware wallet for valuable funds. |
| Mainnet accident | Mainnet sends are disabled in code and UI. Do not enable them casually; test the full flow on testnets and get an audit first. |
| Solana amount precision | `SystemProgram.transfer` takes a JS number of lamports. Practical devnet amounts fit safely in a double; this build is not intended for mainnet-scale balances. |
| No transaction simulation / MEV tooling | Fees are estimated, not simulated. A transfer can still fail on-chain; failed transactions may still cost a fee. |

### What ChainDesk will never ask for

- A seed phrase, mnemonic, recovery phrase, or private key.
- A keystore file, password, or wallet export.
- A token approval, unlimited allowance, or blind signature.
- Remote access to your machine or “support” in a DM.

If any site or person asks for those, it is not ChainDesk.

---

## Wallet support

- **EVM:** any wallet that injects `window.ethereum`, via wagmi's `injected()` connector.
- **Solana:** Phantom via `@solana/wallet-adapter-phantom`. Other Solana adapters can be added.
- **Not included in v0.1:** WalletConnect / Reown AppKit QR pairing, mobile deep links, hardware
  wallet SDKs, and account abstraction. Reown was deferred because no Cloud project ID was
  available; it can be layered in later, but it changes the CSP and adds a relay dependency.

---

## Tokens and assets

- Native assets: ETH on each EVM network, SOL on Solana.
- ERC-20: add a contract address under **Settings → Tracked ERC-20 tokens** or **Overview → Track
  token**. ChainDesk reads `name`, `symbol`, and `decimals` directly from the contract and stores
  the token locally per network.
- SPL tokens, NFTs, token prices, portfolio fiat values, staking, swaps, bridges, ramps, and cards
  are out of scope for v1.
- Incoming transactions are not indexed; Activity only lists sends made through ChainDesk.

---

## Data stored in the browser

| Key | Contents |
| --- | --- |
| `chaindesk:theme` | Selected theme id |
| `chaindesk:network` | Selected chain key |
| `chaindesk:watched` | Watchlist entries (address, label, kind, timestamp), max 25 |
| `chaindesk:tokens` | Tracked ERC-20 metadata, max 50 |
| `chaindesk:history` | Local send records, max 100 |

No addresses, balances, or history are uploaded by ChainDesk. RPC providers and faucet sites have
their own privacy policies.

---

## Deploying

The build is a static SPA in `dist/`.

- **Netlify:** publish `dist`, and keep [`public/_headers`](public/_headers) in the deploy. It sets
  CSP, `nosniff`, `no-referrer`, permissions policy, COOP, and immutable asset caching.
- **Vercel:** import the repo; [`vercel.json`](vercel.json) supplies the same headers. No rewrites
  are needed because routing is hash-based.
- **Any static host:** serve `dist` and configure equivalent headers. If you add a feature that
  needs another origin (WalletConnect relay, custom RPC, analytics), update `connect-src` rather
  than removing the CSP.

The CSP intentionally has no `unsafe-eval`. Vite's production build does not need it. Inline styles
are allowed for the theme picker; inline scripts are not.

---

## Project structure

```text
src/
  components/        UI primitives, modals, cards, layout, icons
  hooks/             EVM ERC-20 and Solana balance hooks
  lib/               chains, formatting, validation, storage, send policy,
                     EVM/Solana clients, tokens, themes, errors
  pages/             Landing, Overview, Receive, Send, Activity, Settings, NotFound
  pages/send/        EVM and Solana send flows
  state/             Preferences, app data, toasts, refresh contexts
  styles/            Single global stylesheet with five theme token sets
  wallet/            wagmi/viem provider, Solana provider, wallet UI context
  router.tsx         Tiny hash router and Link component
public/              theme bootstrap, favicon, manifest, Netlify headers
```

Key modules:

- `src/lib/chains.ts` — chain registry, explorers, faucets, RPC fallbacks.
- `src/lib/sendPolicy.ts` — the mainnet send kill switch.
- `src/lib/validation.ts` — recipient/amount validation, EIP-55 checks.
- `src/lib/storage.ts` — schema-validated localStorage with limits.
- `src/lib/format.ts` — integer-only amount formatting/parsing (no floating-point math).
- `src/wallet/EvmProvider.tsx` — wagmi config, injected connector, RPC transports.

---

## Tests

Vitest covers the pure logic that protects funds:

- exact amount parsing/formatting, including tiny values and precision limits;
- EVM checksum and Solana address validation;
- chain registry, explorer links, and the read-only mainnet send policy;
- theme ids and the Christmas default window.

Run with `npm test`. The suite runs in Node and does not touch the network or a real wallet.

### Dependency audit status

As of December 2026, `npm audit --omit=dev` reports **11 moderate findings**, grouped under two
vulnerable packages in the Solana v1 dependency tree:

| Advisory | Where | Why it is present | Practical exposure |
| --- | --- | --- | --- |
| `stream-json <=3.5.0` — quadratic filters, JSONC re-scans, prototype pollution | `jayson` → `@solana/web3.js@1.99.0` | web3.js v1 still depends on jayson | ChainDesk uses the browser RPC client, not jayson's streaming parser or CLI. No fix is published for the v1 line. |
| `uuid <11.1.1` — missing buffer bounds check in v3/v5/v6 with a supplied buffer | `jayson` → `@solana/web3.js@1.99.0` | jayson pins an older uuid | ChainDesk does not call uuid v3/v5/v6. |

There is no non-breaking fix: `@solana/wallet-adapter` 0.15 requires `@solana/web3.js@^1.99.0`,
and web3.js v2 is a breaking rewrite with different adapter support. The advisories are tracked
here for honesty rather than hidden. Re-run `npm run audit` after dependency updates and revisit
this section when the Solana adapters support web3.js v2.

If you add server-side tooling, do not reuse this Solana v1 graph for untrusted
`stream-json`/jayson input.

---

## FAQ

**Is ChainDesk a wallet?** No. It is a dashboard for a wallet you already control.

**Can I send real funds?** Not in v0.1. Mainnet chains are read-only; writes are limited to testnets.

**Does it store my keys?** No. It has no key input, generation, or storage. It stores only public
addresses, token metadata, preferences, and send history locally.

**Why only injected wallets?** Reown/WalletConnect requires a Cloud project ID and an additional
relay dependency. The injected flow keeps v1 self-contained. Reown AppKit is a documented next step.

**Is it audited?** No. It is an educational portfolio build with an honest threat model. Do not
treat it as production wallet software.

**Why is Christmas the default?** It is December. The default is date-based and can be changed in
Settings; after December 26, Neon Noir becomes the default.
