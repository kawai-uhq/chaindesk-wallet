import { useEffect, useRef, useState } from 'react'
import { Link } from '../router'
import { THEMES } from '../lib/themes'
import { usePreferences } from '../state/PreferencesContext'
import { ThemeSwitcher } from '../components/ThemeSwitcher'
import {
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
  IconEye,
  IconGlobe,
  IconKey,
  IconLock,
  IconQr,
  IconReceive,
  IconSend,
  IconShield,
  IconSpark,
  IconWallet,
  LogoMark,
} from '../components/Icons'

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function useTypewriter(phrases: string[]) {
  const [index, setIndex] = useState(0)
  const [text, setText] = useState(phrases[0] ?? '')
  const [deleting, setDeleting] = useState(false)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])

  useEffect(() => {
    if (reduced) return
    const current = phrases[index % phrases.length]
    const delay = deleting ? 28 : 70
    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (text.length < current.length) {
          setText(current.slice(0, text.length + 1))
        } else {
          window.setTimeout(() => setDeleting(true), 1800)
        }
      } else if (text.length > 0) {
        setText(current.slice(0, text.length - 1))
      } else {
        setDeleting(false)
        setIndex((value) => (value + 1) % phrases.length)
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [text, deleting, index, phrases, reduced])

  return reduced ? phrases[0] ?? '' : text
}

function useReveal() {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.reveal'))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach((node) => node.classList.add('is-visible'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [])
}

function useCursorGlow() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      node.style.setProperty('--glow-x', `${event.clientX}px`)
      node.style.setProperty('--glow-y', `${event.clientY}px`)
      node.classList.add('is-on')
    }
    window.addEventListener('pointermove', handleMove, { passive: true })
    return () => window.removeEventListener('pointermove', handleMove)
  }, [])
  return ref
}

const FEATURES = [
  {
    icon: IconWallet,
    title: 'Bring your own wallet',
    body: 'MetaMask, Rabby, Brave or Phantom stays in charge. ChainDesk only asks for signatures; it never holds a private key.',
  },
  {
    icon: IconGlobe,
    title: 'Multichain by default',
    body: 'Ethereum Sepolia, Base Sepolia, Arbitrum Sepolia and Solana Devnet share one interface. Mainnets are watch-only.',
  },
  {
    icon: IconEye,
    title: 'Watch-only mode',
    body: 'Follow any EVM or Solana address without connecting a wallet. Perfect for a cold wallet, a friend, or a treasury.',
  },
  {
    icon: IconSend,
    title: 'Sends with a real confirmation',
    body: 'Every transfer shows network, recipient, asset, amount and fee before your wallet asks you to sign.',
  },
  {
    icon: IconQr,
    title: 'Receive without mistakes',
    body: 'A QR code and copy button for the exact network and address. Faucet links for every testnet are built in.',
  },
  {
    icon: IconLock,
    title: 'No backend, no telemetry',
    body: 'Static hosting, local storage, public RPC endpoints. There is no account, no analytics script, no server to breach.',
  },
]

const FAQ = [
  {
    q: 'Is ChainDesk a wallet?',
    a: 'No. It is a dashboard that connects to a wallet you already control. Your private key and seed phrase stay inside MetaMask or Phantom. ChainDesk has no seed-phrase input at all.',
  },
  {
    q: 'Can I send real funds?',
    a: 'Not in v0.1. Mainnet networks are visible in read-only mode; sending is limited to testnets (Sepolia, Base Sepolia, Arbitrum Sepolia and Solana Devnet) with free faucet funds.',
  },
  {
    q: 'Which wallets work today?',
    a: 'Any browser-injected EVM wallet (MetaMask, Rabby, Brave Wallet, Coinbase Wallet extension) and Phantom for Solana. WalletConnect / Reown AppKit is a planned v0.2 addition.',
  },
  {
    q: 'Is the code audited?',
    a: 'No. This is an educational, unaudited portfolio build. The README includes an honest threat model. Use it to learn and demo — not as a production wallet.',
  },
  {
    q: 'What data is stored?',
    a: 'Your theme choice, selected network, watchlist, tracked tokens and sent-transaction history are stored locally in your browser. No addresses or activity are uploaded anywhere by ChainDesk.',
  },
]

export function LandingPage() {
  const typed = useTypewriter([
    'without handing over your keys.',
    'across EVM testnets and Solana.',
    'with a watch-only mode.',
    'in one quiet dashboard.',
  ])
  const cursorGlow = useCursorGlow()
  const { theme, setTheme } = usePreferences()
  useReveal()

  return (
    <div className="landing">
      <div className="cursor-glow" ref={cursorGlow} aria-hidden="true" />
      <div className="landing-orbs" aria-hidden="true">
        <span className="orb orb--one" />
        <span className="orb orb--two" />
        <span className="orb orb--three" />
      </div>

      <header className="landing-nav">
        <div className="landing-nav__inner">
          <Link to="/" className="brand" aria-label="ChainDesk home">
            <LogoMark size={34} />
            <span className="brand__text">
              <strong>ChainDesk</strong>
              <small>multichain desk</small>
            </span>
          </Link>
          <nav className="landing-links" aria-label="Landing navigation">
            <button type="button" className="nav-text" onClick={() => scrollToId('features')}>
              Features
            </button>
            <button type="button" className="nav-text" onClick={() => scrollToId('security')}>
              Security
            </button>
            <button type="button" className="nav-text" onClick={() => scrollToId('themes')}>
              Themes
            </button>
            <button type="button" className="nav-text" onClick={() => scrollToId('faq')}>
              FAQ
            </button>
          </nav>
          <div className="landing-nav__actions">
            <ThemeSwitcher compact />
            <Link to="/app" className="btn btn--primary btn--sm">
              Launch app
              <IconArrowRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero__inner">
            <div className="hero__copy">
              <span className="hero__eyebrow">
                <span className="status-dot" /> v0.1 · non-custodial · testnet-first
              </span>
              <h1>
                Every chain.
                <br />
                <span className="gradient-text">One desk.</span>
              </h1>
              <p className="hero__typed" aria-live="off">
                <span className="mono">connect wallet</span>
                <span className="hero__typed-caret" aria-hidden="true" />
                <span>{typed}</span>
              </p>
              <p className="hero__lede">
                A quiet command center for EVM testnets and Solana devnet. Check balances, receive
                with a QR, and send with a full confirmation — signed inside the wallet you already
                trust.
              </p>
              <div className="hero__actions">
                <Link to="/app" className="btn btn--primary btn--lg">
                  Open ChainDesk
                  <IconArrowRight size={18} />
                </Link>
                <button type="button" className="btn btn--ghost btn--lg" onClick={() => scrollToId('security')}>
                  <IconShield size={18} />
                  See the security model
                </button>
              </div>
              <ul className="hero__trust">
                <li>
                  <IconCheck size={15} /> No seed-phrase input
                </li>
                <li>
                  <IconCheck size={15} /> No custody
                </li>
                <li>
                  <IconCheck size={15} /> No telemetry
                </li>
              </ul>
            </div>

            <div className="hero__visual" aria-label="Preview of the ChainDesk dashboard">
              <div className="preview-glow" aria-hidden="true" />
              <div className="wallet-preview">
                <div className="wallet-preview__top">
                  <span className="wallet-preview__brand">
                    <LogoMark size={24} /> chaindesk
                  </span>
                  <span className="chip chip--testnet">Testnet</span>
                </div>
                <div className="wallet-preview__network">
                  <span className="network-pill">
                    <span className="status-dot" /> Ethereum Sepolia
                  </span>
                  <span className="wallet-preview__preview">preview</span>
                </div>
                <div className="wallet-preview__balance">
                  <span>Total on Sepolia</span>
                  <strong>
                    2.481 <small>ETH</small>
                  </strong>
                  <span className="wallet-preview__delta">Faucet funds only · no real value</span>
                </div>
                <svg className="sparkline" viewBox="0 0 300 64" role="img" aria-label="Decorative balance chart">
                  <defs>
                    <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 48 C24 44 36 30 58 34 S96 44 116 30 S150 16 174 24 S210 38 230 26 S266 14 300 18 L300 64 L0 64 Z"
                    fill="url(#spark-fill)"
                  />
                  <path
                    d="M0 48 C24 44 36 30 58 34 S96 44 116 30 S150 16 174 24 S210 38 230 26 S266 14 300 18"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="wallet-preview__rows">
                  <div className="preview-row">
                    <span className="coin-dot coin-dot--blue" />
                    <span className="preview-row__name">
                      <strong>Base Sepolia</strong>
                      <small>0x71c4…9f20</small>
                    </span>
                    <span className="preview-row__amount">0.942 ETH</span>
                  </div>
                  <div className="preview-row">
                    <span className="coin-dot coin-dot--green" />
                    <span className="preview-row__name">
                      <strong>Solana Devnet</strong>
                      <small>7xKQ…m3aP</small>
                    </span>
                    <span className="preview-row__amount">12.50 SOL</span>
                  </div>
                  <div className="preview-row preview-row--watch">
                    <span className="coin-dot coin-dot--violet" />
                    <span className="preview-row__name">
                      <strong>Watched treasury</strong>
                      <small>0x8f2a…c41d</small>
                    </span>
                    <span className="chip chip--muted">read only</span>
                  </div>
                </div>
                <div className="wallet-preview__actions">
                  <span className="preview-action">
                    <IconSend size={15} /> Send
                  </span>
                  <span className="preview-action">
                    <IconReceive size={15} /> Receive
                  </span>
                  <span className="preview-action preview-action--muted">
                    <IconQr size={15} /> QR
                  </span>
                </div>
              </div>
              <div className="floating-note floating-note--shield">
                <IconShield size={18} />
                <span>
                  <strong>Keys never leave</strong>
                  <small>your wallet</small>
                </span>
              </div>
              <div className="floating-note floating-note--networks">
                <IconGlobe size={18} />
                <span>
                  <strong>4 testnets</strong>
                  <small>one interface</small>
                </span>
              </div>
            </div>
          </div>

          <div className="hero__stats reveal">
            <div>
              <strong>8</strong>
              <span>networks mapped</span>
            </div>
            <div>
              <strong>2</strong>
              <span>wallet families</span>
            </div>
            <div>
              <strong>0</strong>
              <span>secrets stored</span>
            </div>
            <div>
              <strong>5</strong>
              <span>colour themes</span>
            </div>
          </div>
        </section>

        <section className="section" id="features">
          <div className="section__inner">
            <div className="section-heading reveal">
              <span className="eyebrow">Features</span>
              <h2>A dashboard that stays out of the way.</h2>
              <p>
                No accounts, no swaps, no noise. The essentials, designed carefully enough to show
                in a portfolio and honest enough to learn from.
              </p>
            </div>
            <div className="feature-grid">
              {FEATURES.map((feature, index) => {
                const Icon = feature.icon
                return (
                  <article
                    key={feature.title}
                    className="feature-card reveal"
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <span className="feature-card__icon">
                      <Icon size={21} />
                    </span>
                    <h3>{feature.title}</h3>
                    <p>{feature.body}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="section section--steps">
          <div className="section__inner">
            <div className="section-heading reveal">
              <span className="eyebrow">How it works</span>
              <h2>Three steps, zero custody.</h2>
            </div>
            <ol className="steps">
              <li className="step reveal">
                <span className="step__number">01</span>
                <h3>Connect or watch</h3>
                <p>Pick MetaMask or Phantom, or paste any address to follow it read-only.</p>
              </li>
              <li className="step reveal">
                <span className="step__number">02</span>
                <h3>See everything</h3>
                <p>Native balances and tracked ERC-20 tokens, grouped by the network you select.</p>
              </li>
              <li className="step reveal">
                <span className="step__number">03</span>
                <h3>Sign in your wallet</h3>
                <p>On testnets, review the full confirmation and approve the transfer in your wallet.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="section section--security" id="security">
          <div className="section__inner security-grid">
            <div className="security-copy reveal">
              <span className="eyebrow">Security model</span>
              <h2>
                Built around one rule:
                <br />
                <span className="gradient-text">your keys never enter this app.</span>
              </h2>
              <p>
                ChainDesk is non-custodial by architecture, not by promise. There is no vault, no
                password, no encrypted seed phrase in browser storage — because there is no seed
                phrase field.
              </p>
              <div className="security-rule">
                <IconKey size={20} />
                <div>
                  <strong>No key material, anywhere.</strong>
                  <p>No private keys, no mnemonic, no eth_sign, no blind signing, no token approvals.</p>
                </div>
              </div>
            </div>
            <div className="security-checks reveal">
              {[
                ['Keys live in MetaMask / Phantom', 'ChainDesk only receives addresses and asks for signatures.'],
                ['Explicit confirmation screen', 'Network, recipient, amount and estimated fee before every send.'],
                ['Testnet-first write policy', 'Mainnet definitions are shipped read-only; sends are blocked in code.'],
                ['No backend or analytics', 'Static files, local storage, public RPC endpoints. No account to create.'],
                ['Strict CSP for deploys', 'Netlify and Vercel headers limit scripts, frames and network access.'],
                ['Honest limitations', 'Unaudited educational build; README documents XSS, RPC and browser-wallet risk.'],
              ].map(([title, body]) => (
                <div className="security-check" key={title}>
                  <span className="security-check__mark">
                    <IconCheck size={15} />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <p>{body}</p>
                  </div>
                </div>
              ))}
              <p className="security-fineprint">
                ChainDesk will never ask for your seed phrase. If any site does, it is not
                ChainDesk.
              </p>
            </div>
          </div>
        </section>

        <section className="section" id="themes">
          <div className="section__inner">
            <div className="section-heading reveal">
              <span className="eyebrow">Themes</span>
              <h2>Five moods. Same desk.</h2>
              <p>Pick a palette once — it follows you from the landing page into the app.</p>
            </div>
            <div className="theme-grid">
              {THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`theme-card reveal ${theme === item.id ? 'is-active' : ''}`.trim()}
                  onClick={() => setTheme(item.id)}
                  aria-pressed={theme === item.id}
                >
                  <span
                    className="theme-card__preview"
                    style={{
                      background: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})`,
                    }}
                  >
                    <span className="theme-card__preview-bar" />
                    <span className="theme-card__preview-bar theme-card__preview-bar--short" />
                    <span className="theme-card__preview-dot" />
                  </span>
                  <span className="theme-card__name">
                    {item.name}
                    {theme === item.id ? <IconCheck size={15} /> : null}
                  </span>
                  <small>{item.description}</small>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="section__inner faq-grid">
            <div className="section-heading reveal">
              <span className="eyebrow">FAQ</span>
              <h2>Questions worth asking.</h2>
              <p>If something is not answered here, the README goes deeper.</p>
            </div>
            <div className="faq-list reveal">
              {FAQ.map((item, index) => (
                <details key={item.q} className="faq-item" open={index === 0}>
                  <summary>
                    {item.q}
                    <span className="faq-item__plus" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="cta-band">
          <div className="cta-band__inner reveal">
            <span className="cta-band__icon">
              <IconSpark size={22} />
            </span>
            <div>
              <h2>Bring a wallet, or just watch an address.</h2>
              <p>Open the dashboard and explore testnet balances in under a minute.</p>
            </div>
            <Link to="/app" className="btn btn--primary btn--lg">
              Launch ChainDesk
              <IconArrowUpRight size={18} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <div className="landing-footer__brand">
            <LogoMark size={28} />
            <div>
              <strong>ChainDesk</strong>
              <p>Non-custodial multichain dashboard · v0.1.0</p>
            </div>
          </div>
          <p className="landing-footer__note">
            Educational, unaudited software. Testnets only for writes. Never share a seed phrase,
            even with a site that looks like this one.
          </p>
          <div className="landing-footer__links">
            <button type="button" className="nav-text" onClick={() => scrollToId('security')}>
              Security
            </button>
            <button type="button" className="nav-text" onClick={() => scrollToId('faq')}>
              FAQ
            </button>
            <Link to="/app" className="nav-text">
              Open app
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
