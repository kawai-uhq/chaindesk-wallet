# ChainDesk

A non-custodial, multichain wallet that runs entirely in your browser. ChainDesk generates or
imports a BIP-39 recovery phrase, seals it locally with AES-256-GCM, derives one account per chain,
and signs real mainnet transactions on your device. There is no backend, no account, no telemetry,
and no cloud copy of your keys.

> **Unaudited software.** ChainDesk is an independent build, not an audited commercial wallet. Test
> with small amounts first, keep an offline backup of your recovery phrase, and review the source
> before trusting it with meaningful funds.

---

## Features

- **Built-in encrypted vault** — create a 12- or 24-word BIP-39 phrase or restore an existing one.
  The phrase is encrypted with a password using PBKDF2-HMAC-SHA256 and AES-256-GCM before it touches
  `localStorage`.
- **Real local signing** — Bitcoin, Litecoin, EVM, Solana and Tron keys are derived on demand from
  the vault mnemonic. Transactions are signed in the browser, not by a remote service.
- **Fifteen networks** — Bitcoin, Litecoin, Ethereum, Base, Arbitrum One, OP Mainnet, Polygon,
  Avalanche C-Chain, BNB Smart Chain, Gnosis, Linea, Scroll, ZKsync Era, Solana and Tron, plus 151
  curated native and token assets.
- **Friendly wallet UI** — a vault-first shell with onboarding, unlock, portfolio, asset detail,
  a searchable markets screen, send, receive, activity and settings. Warm off-white surfaces, large
  rounded cards, self-hosted Instrument Sans, five themes and a responsive layout down to phones.
  Motion-powered page transitions, staggered asset rows, animated allocation and balance count-ups
  respect the operating system's reduced-motion setting.
- **Live balances and prices** — UTXO balances from Esplora, EVM balances from public RPCs, Solana
  and Tron account data, and fiat values from CoinGecko. Refresh happens on unlock, every two
  minutes while the tab is visible, and on demand.
- **Send flow with a real review step** — asset picker, recipient validation, MAX handling,
  family-specific fee quotes, a full confirmation screen, and a first-mainnet-send acknowledgement.
- **Receive** — locally generated QR code, copy button, per-chain address list, and token contract
  warnings where relevant.
- **Local activity history** — sends are recorded with their confirmation status and namespaced by
  vault so importing a different wallet does not mix histories.
- **Encrypted backup and restore** — export/import the already-encrypted vault JSON, change the
  password, reveal the phrase after re-authentication, or reset the browser copy.
- **Strict deployment headers** — CSP, `nosniff`, `no-referrer`, permissions policy and COOP for
  Netlify and Vercel.
- **No cookies, analytics, remote fonts, token approvals or arbitrary contract calls.**

Instrument Sans is self-hosted under the SIL Open Font License 1.1; the license text ships in
[`public/licenses/`](public/licenses).

---

## Supported networks

Every network below supports real sends from the vault. Testnets remain available in the legacy
external-wallet flow, but the primary app is mainnet-first.

| Network | Family | Asset | Send | Data source |
| --- | --- | --- | --- | --- |
| Bitcoin | UTXO | BTC | Yes | `mempool.space` Esplora |
| Litecoin | UTXO | LTC | Yes | `litecoinspace.org` Esplora |
| Ethereum | EVM | ETH | Yes | Public EVM RPC |
| Base | EVM | ETH | Yes | Public EVM RPC |
| Arbitrum One | EVM | ETH | Yes | Public EVM RPC |
| OP Mainnet | EVM | ETH | Yes | Public EVM RPC |
| Polygon | EVM | POL | Yes | Public EVM RPC |
| Avalanche C-Chain | EVM | AVAX | Yes | Public EVM RPC |
| BNB Smart Chain | EVM | BNB | Yes | Public EVM RPC |
| Gnosis | EVM | XDAI | Yes | Public EVM RPC |
| Linea | EVM | ETH | Yes | Public EVM RPC |
| Scroll | EVM | ETH | Yes | Public EVM RPC |
| ZKsync Era | EVM | ETH | Yes | Public EVM RPC |
| Solana | Solana | SOL | Yes | Public Solana RPC |
| Tron | Tron | TRX | Yes | TronGrid |

All addresses use account index 0:

| Family | Derivation path |
| --- | --- |
| Bitcoin (native SegWit) | `m/84'/0'/0'/0/0` |
| Litecoin (native SegWit) | `m/84'/2'/0'/0/0` |
| EVM (Ethereum, Base, Arbitrum, OP, Polygon, Avalanche, BSC, Gnosis, Linea, Scroll, ZKsync) | `m/44'/60'/0'/0/0` |
| Solana | `m/44'/501'/0'/0'` |
| Tron | `m/44'/195'/0'/0/0` |

The same EVM address receives ETH and every ERC-20 on all supported EVM chains.

### Assets

The registry ships 151 assets across the fifteen networks: 15 native coins (ETH is native on seven
networks), 42 stablecoins, 30 wrapped and staked assets, 29 governance tokens, 27 DeFi tokens and 8
meme coins. Examples:

- USDT, USDC and DAI on the supported EVM networks where verified contracts exist.
- USDC and USDT on Solana; USDT and USDD on Tron.
- WBTC on Ethereum, Arbitrum, OP Mainnet, Polygon, Linea and ZKsync Era; cbBTC on Base; BTC.b on
  Avalanche.
- wstETH on Ethereum, Base, Arbitrum, OP Mainnet and Linea; stETH and rETH on Ethereum; mSOL and
  JitoSOL on Solana.
- DeFi and governance majors such as AAVE, UNI, LINK, CRV, COMP, MKR, LDO, GMX, PENDLE, CAKE, JUP,
  ONDO and ARB.
- Meme coins such as PEPE, SHIB, BONK, WIF, BRETT, DEGEN, TOSHI and POPCAT.

The Markets screen reads the same registry and price cache as the portfolio, so it adds no extra
network calls. The list is intentionally curated and verified for decimals, contracts and Coingecko
ids. “Every crypto” is not a finite feature: newer or long-tail tokens are not auto-discovered, and
arbitrary token import is not exposed in the vault UI. Add assets in
[`src/lib/assets.ts`](src/lib/assets.ts) after verifying the contract, decimals and CoinGecko id.

---

## Quick start

Requirements: Node.js 20+ and npm.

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
range required by the wallet adapter). Commit `package-lock.json`.

> **Android / Termux tip:** build from internal storage (for example `~/wallet`), not shared
> `/sdcard`. The FUSE mount blocks npm's `.bin` symlinks and native bundler files. If symlinks are
> the only problem, `npm install --no-bin-links` gets past that, but Vite and Vitest still need a
> filesystem that can load native code. Run tests and builds from a copy under `$TMPDIR`.

### First run

1. Open the app. Choose **Create a new vault** or **Restore from recovery phrase**.
2. Set a vault password. It encrypts the mnemonic locally; it is not sent anywhere and cannot be
   reset by ChainDesk.
3. Write the recovery phrase down offline. Verify the requested words, then open the wallet.
4. Unlock with your password. The default auto-lock is five minutes.
5. Use **Receive** to fund an address. Use **Send** to review and sign a transfer.

### Sending

The send screen supports BTC, LTC, native EVM coins, ERC-20s, SOL, SPL tokens, TRX and TRC-20
USDT. Fees are quoted before confirmation:

- **Bitcoin / Litecoin:** Esplora fee estimates, automatic selection of confirmed UTXOs, change back
  to the same address, dust-limit checks. MAX subtracts the estimated fee; pending receives become
  spendable only after confirmation.
- **EVM:** EIP-1559 fee estimate from the network (`maxFeePerGas` / `maxPriorityFeePerGas`); ERC-20
  sends use standard `transfer`. MAX subtracts gas for native sends and uses the full token balance
  for tokens.
- **Solana:** recent blockhash and fee query; SPL sends create the recipient's associated token
  account first when needed and include its rent in the quote.
- **Tron:** TronGrid `createtransaction` / `triggersmartcontract`, locally signed and broadcast.
  TRX fees are estimated; TRC-20 sends need TRX in the account for energy/bandwidth.

The first mainnet send requires an explicit acknowledgement. Every confirmation lists the network,
full sender, full recipient, amount and fee. Blockchain transfers are irreversible.

---

## Security model

ChainDesk is non-custodial by architecture:

- **Vault encryption.** The mnemonic is sealed with AES-256-GCM. The key is derived from the
  password with PBKDF2-HMAC-SHA256, 600,000 iterations, a random 16-byte salt and random 12-byte IV.
  Ciphertext is bound to the AAD `chaindesk:vault:v1`. The encrypted record is the only vault data in
  `localStorage`; the phrase is never stored in plaintext.
- **Local derivation and signing.** Bitcoin and Litecoin use BIP84 native SegWit; EVM uses BIP44;
  Solana uses SLIP-0010 Ed25519 all-hardened derivation; Tron uses BIP44 secp256k1. Private keys
  exist only in the unlocked tab's memory for the duration of an operation.
- **No approvals or arbitrary calls.** EVM writes are native transfers and ERC-20 `transfer`.
  Solana writes are System transfers and SPL `TransferChecked`. Tron writes are TRX or TRC-20
  transfers. There is no `eth_sign`, `personal_sign`, typed data, token approval, swap, bridge or
  arbitrary contract call.
- **Recipient validation.** EVM addresses must be `0x` + 40 hex characters and pass EIP-55 checksum
  validation when mixed-case. Bitcoin and Litecoin addresses are checked against their network
  prefixes and checksums. Solana keys must parse as Ed25519 public keys. Tron addresses must be
  base58check with the `0x41` prefix.
- **Password hardening.** Passwords are NFKC-normalised, minimum 10 characters. Five failed unlock
  attempts lock the unlock screen for 30 seconds. PBKDF2 adds deliberate cost to offline guessing,
  but a weak password remains weak.
- **Backups.** Export produces the same encrypted record as the browser copy. The backup is useless
  without the password. The recovery phrase restores the wallet in any BIP-39 wallet configured with
  the same derivation paths listed above.
- **No backend or telemetry.** RPC and price requests go directly from the browser to public
  endpoints. Theme, vault, settings and activity stay in `localStorage`.
- **Deployment headers.** CSP blocks inline scripts, frames, objects and unknown form targets.
  Inline styles are allowed because themes and progress UI use React `style` props.

### Threat model and honest limitations

| Risk | Mitigation / reality |
| --- | --- |
| App or dependency compromise | A malicious script on this origin can read the unlocked vault and request signatures. CSP reduces the attack surface, but it cannot save a compromised origin or supply chain. Review dependencies and self-host if that matters. |
| Phishing / lookalike site | ChainDesk asks for a recovery phrase only inside its own local create/restore screen. A support agent, email, chat or pop-up never needs it. Verify the URL before typing anything. |
| Lost password or cleared browser storage | There is no server-side recovery. Without the recovery phrase or encrypted backup, the vault cannot be restored. On-chain funds remain, but access is gone. |
| Malware, keyloggers, clipboard hijacks | A compromised device can capture passwords, phrases or clipboard contents. Compare the full recipient on the confirmation screen. Use a clean device for meaningful funds. |
| Public RPC privacy | Public nodes see your IP and queried addresses. Use your own RPC endpoints if privacy matters. RPC data is treated as untrusted; transactions are built and signed locally. |
| Mainnet mistakes | Sends are irreversible. The first send requires acknowledgement, and every review shows the full address and network. Send a small test amount first. |
| Token contracts | The registry is curated, but a token contract can still behave unexpectedly. ChainDesk does not request approvals; it only calls `transfer`. |
| No transaction simulation | Fees are estimated, not simulated. A transfer can fail on-chain and still cost a fee, especially on Tron. |
| Single account index | All chains use index 0. Additional accounts, hardware wallets, multisig and account abstraction are not implemented. |
| Incoming history | Activity records only sends made by this wallet. Incoming transfers are visible in a block explorer, not indexed by ChainDesk. |
| Solana native precision | `SystemProgram.transfer` takes lamports as a JS number. The send guard rejects values above `Number.MAX_SAFE_INTEGER` lamports, which is far above practical wallet balances. |
| Unaudited code | No third-party audit exists. Treat this as experimental software and test with small amounts. |

---

## Data stored in the browser

| Key | Contents |
| --- | --- |
| `chaindesk:vault:v1` | Encrypted vault record: version, KDF parameters, salt, IV, ciphertext, creation time. No plaintext phrase. |
| `chaindesk:vault:settings:v1` | Auto-lock minutes, hide-balances flag, mainnet acknowledgement flag. |
| `chaindesk:vault:activity:v1` | Send records (asset, amount, counterparty, txid, fee, status), tagged with the vault's EVM address. |
| `chaindesk:theme` | Selected theme id. |

No recovery phrase, private key, balance or activity list is uploaded by ChainDesk. RPC providers,
CoinGecko and explorer links have their own privacy policies.

The older external-wallet/testnet screens and their storage keys still exist under `src/pages/` and
`src/lib/` for reference, but the production [`src/App.tsx`](src/App.tsx) mounts the vault app only.

---

## Deploying

The build is a static SPA in `dist/`.

- **Vercel:** import the repository; [`vercel.json`](vercel.json) supplies the security headers.
  No rewrites are needed because routing is hash-based.
- **Netlify:** publish `dist` and keep [`public/_headers`](public/_headers).
- **Any static host:** serve `dist` with equivalent headers. The app needs HTTPS for WebCrypto and
  clipboard access.
- **GitHub → Vercel:** commit the source and lockfile, import the repo in Vercel, keep the default
  build command (`npm run build`) and output directory (`dist`).

The CSP allows `connect-src https: wss:` because the wallet talks to several public RPCs and
CoinGecko. If you self-host with fixed endpoints, narrow `connect-src` to those origins. The CSP
intentionally has no `unsafe-eval`; Vite's production build does not need it.

Routes are hash-based: `#/app`, `#/app/asset/:id`, `#/app/send?asset=…`, `#/app/receive?asset=…`,
`#/app/activity`, `#/app/settings`.

---

## Project structure

```text
src/
  App.tsx                  Vault gate: loading → onboarding/unlock → app shell
  components/              Shared UI primitives, icons, modals, theme switcher
  components/vault/        AssetIcon, PasswordField, RestoreBackupModal, VaultLayout
  lib/
    vaultCrypto.ts         AES-256-GCM + PBKDF2 record creation/decryption
    vaultMnemonic.ts       BIP-39 generation, validation, word verification
    vaultStore.ts          Encrypted vault/settings persistence and auto-lock options
    vaultDerive.ts         BIP84/BIP44/SLIP-0010 derivation and address encoding
    vaultChains.ts         Chain registry, RPCs, explorers, families
    assets.ts              Curated native/token registry with decimals and contracts
    portfolio.ts           UTXO/EVM/Solana/Tron balance loaders
    prices.ts              CoinGecko price fetch and parsing
    sendUtxo.ts            BTC/LTC UTXO selection, fee quote, signing, broadcast
    sendEvm.ts             EVM native/ERC-20 quote, signing, broadcast
    sendSolana.ts          SOL/SPL quote, signing, broadcast
    solanaToken.ts         Minimal SPL Token + ATA instruction encoders
    sendTron.ts            TRX/TRC-20 creation, signing, broadcast
    vaultActivity.ts       Local activity persistence and status polling
    vaultValidation.ts     Per-family recipient validation
  pages/vault/             Onboarding, Unlock, Portfolio, Markets, AssetDetail,
                           Send, Receive, Activity, Settings
  state/                   Vault, Portfolio, Activity, Preferences, Toast providers
  styles/                  global.css theme tokens + vault.css wallet screens
  vault/router.tsx         Hash router, path helpers and Link
public/                    theme bootstrap, favicon, manifest, Netlify headers
```

Key modules:

- [`src/lib/vaultCrypto.ts`](src/lib/vaultCrypto.ts) — the encryption format and KDF bounds.
- [`src/lib/vaultDerive.ts`](src/lib/vaultDerive.ts) — the derivation paths that protect funds.
- [`src/lib/sendPolicy.ts`](src/lib/sendPolicy.ts) — the mainnet send flag used by the legacy flow.
- [`src/lib/vaultActivity.ts`](src/lib/vaultActivity.ts) — wallet-namespaced local history.
- [`src/state/VaultContext.tsx`](src/state/VaultContext.tsx) — unlock, auto-lock, lockout,
  password change, reveal, backup, reset and signing-key access.

---

## Tests

`npm test` runs 79 Vitest checks in Node without touching the network or a real wallet. Coverage
includes:

- BIP84 Bitcoin test vectors, Litecoin/Solana/Tron derivation and address consistency;
- vault encryption/decryption, KDF bounds, password policy and malformed record rejection;
- BIP-39 generation/normalisation and word verification;
- recipient validation and EIP-55 checksum rejection;
- integer-only amount parsing/formatting and fee/UTXO quote math;
- TRON `r || s || v` signature encoding and public-key recovery;
- SPL associated-token derivation and byte-exact `TransferChecked` encoding;
- CoinGecko parsing, route parsing and activity-record shape.

The suite does not broadcast transactions. Always make a small live test send before moving a
larger balance.

### Dependency audit status

As of December 2026, `npm audit --omit=dev` reports **11 moderate findings and no high or critical
findings**, all in the Solana v1 dependency tree:

| Advisory | Where | Why it is present | Practical exposure |
| --- | --- | --- | --- |
| `stream-json <=3.5.0` — quadratic filters, JSONC re-scans, prototype pollution | `jayson` → `@solana/web3.js@1.99.0` | web3.js v1 still depends on jayson | ChainDesk uses the browser RPC client, not jayson's streaming parser or CLI. No fix is published for the v1 line. |
| `uuid <11.1.1` — missing buffer bounds check in v3/v5/v6 with a supplied buffer | `jayson` → `@solana/web3.js@1.99.0` | jayson pins an older uuid | ChainDesk does not call uuid v3/v5/v6. |
| Wallet-adapter advisories | `@solana/wallet-adapter-*` | They inherit the web3.js v1 graph | The injected Phantom flow is the only adapter used by the legacy UI; the vault flow does not use the adapter at all. |

The former high-severity `bigint-buffer` finding was removed by replacing `@solana/spl-token` with
three local instruction encoders in [`src/lib/solanaToken.ts`](src/lib/solanaToken.ts). They were
verified byte-for-byte against `@solana/spl-token` 0.4.15 before the dependency was dropped. There is
still no non-breaking fix for the web3.js v1 advisories until Solana adapters support web3.js v2;
re-run `npm run audit` after dependency updates.

---

## FAQ

**Is ChainDesk a wallet?** Yes. It generates or restores a BIP-39 vault, derives accounts, signs and
broadcasts real transactions locally.

**Can I send real funds?** Yes, on all fifteen supported networks. Start with a small amount and
confirm the full address on the review screen.

**Does it store my keys?** Only the password-encrypted vault record is stored. Private keys are
derived in memory after unlock. Without the password, recovery phrase or backup, the vault cannot be
opened.

**Does ChainDesk have a server?** No. It is a static app. Public RPCs and CoinGecko receive network
requests from your browser, but never your phrase or private keys.

**Can I use a hardware wallet?** Not yet. Hardware wallets, WalletConnect, mobile deep links and
account abstraction are future work.

**Which theme is the default?** Linen, a warm ivory theme with saffron and lime accents. Cloud,
Midnight, Orchid and Forest are available in Settings; the choice is stored locally.

**Is it audited?** No. It is an experimental, unaudited build with an honest threat model. Do not
treat it as a substitute for a reviewed commercial wallet.
