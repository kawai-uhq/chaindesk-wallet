import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import type { AssetDefinition } from './assets'
import {
  associatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  createTransferCheckedInstruction,
} from './solanaToken'
import { VAULT_CHAIN_BY_KEY } from './vaultChains'

export interface SolanaQuote {
  fee: bigint
  ataRent: bigint
  needsAta: boolean
  total: bigint
}

export interface SolanaTransferResult {
  signature: string
  blockhash: string
  lastValidBlockHeight: number
  ataCreated: boolean
}

function connection(): Connection {
  const chain = VAULT_CHAIN_BY_KEY.solana
  if (chain.family !== 'solana') throw new Error('Solana is not configured.')
  return new Connection(chain.rpcUrl, 'confirmed')
}

function assertSolanaAsset(asset: AssetDefinition): void {
  if (asset.chainKey !== 'solana' || (asset.kind !== 'native' && asset.kind !== 'spl')) {
    throw new Error('This asset cannot be sent on Solana.')
  }
}

async function buildTransfer(input: {
  asset: AssetDefinition
  privateKey: Uint8Array
  to: string
  amount: bigint
}): Promise<{
  transaction: Transaction
  latest: { blockhash: string; lastValidBlockHeight: number }
  fee: bigint
  ataRent: bigint
  needsAta: boolean
}> {
  assertSolanaAsset(input.asset)
  if (input.amount <= 0n) throw new Error('Enter an amount greater than zero.')
  if (input.privateKey.length !== 32) throw new Error('Invalid Solana signing key.')

  const conn = connection()
  const owner = Keypair.fromSeed(input.privateKey)
  const recipient = new PublicKey(input.to)
  if (!PublicKey.isOnCurve(recipient.toBytes())) {
    throw new Error('That is a program or token account, not a wallet address. Ask for the wallet address.')
  }
  const recipientAccount = await conn.getAccountInfo(recipient, 'confirmed')
  if (recipientAccount && !recipientAccount.owner.equals(SystemProgram.programId)) {
    throw new Error('That address belongs to a token or program account. Ask for the wallet address.')
  }
  const transaction = new Transaction()
  let ataRent = 0n
  let needsAta = false

  if (input.asset.kind === 'native') {
    if (input.amount > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error('This amount exceeds the safe transfer range for SOL in this build.')
    }
    transaction.add(
      SystemProgram.transfer({
        fromPubkey: owner.publicKey,
        toPubkey: recipient,
        lamports: Number(input.amount),
      }),
    )
  } else {
    if (!input.asset.contract) throw new Error('SPL mint is missing.')
    const mint = new PublicKey(input.asset.contract)
    const source = associatedTokenAddress(mint, owner.publicKey)
    const destination = associatedTokenAddress(mint, recipient)
    const destinationInfo = await conn.getAccountInfo(destination, 'confirmed')
    if (!destinationInfo) {
      needsAta = true
      ataRent = BigInt(await conn.getMinimumBalanceForRentExemption(165))
      transaction.add(
        createAssociatedTokenAccountInstruction(
          owner.publicKey,
          destination,
          recipient,
          mint,
        ),
      )
    }
    transaction.add(
      createTransferCheckedInstruction(
        source,
        mint,
        destination,
        owner.publicKey,
        input.amount,
        input.asset.decimals,
      ),
    )
  }

  const latest = await conn.getLatestBlockhash('confirmed')
  transaction.feePayer = owner.publicKey
  transaction.recentBlockhash = latest.blockhash
  const feeResponse = await conn.getFeeForMessage(transaction.compileMessage(), 'confirmed')
  const fee = BigInt(feeResponse.value ?? 5_000)
  return {
    transaction,
    latest,
    fee,
    ataRent,
    needsAta,
  }
}

export async function quoteSolanaTransfer(input: {
  asset: AssetDefinition
  privateKey: Uint8Array
  to: string
  amount: bigint
}): Promise<SolanaQuote> {
  const built = await buildTransfer(input)
  return {
    fee: built.fee,
    ataRent: built.ataRent,
    needsAta: built.needsAta,
    total: built.fee + built.ataRent,
  }
}

export async function sendSolanaTransfer(input: {
  asset: AssetDefinition
  privateKey: Uint8Array
  to: string
  amount: bigint
}): Promise<SolanaTransferResult> {
  const built = await buildTransfer(input)
  const owner = Keypair.fromSeed(input.privateKey)
  built.transaction.sign(owner)
  const signature = await connection().sendRawTransaction(built.transaction.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
    preflightCommitment: 'confirmed',
  })
  return {
    signature,
    blockhash: built.latest.blockhash,
    lastValidBlockHeight: built.latest.lastValidBlockHeight,
    ataCreated: built.needsAta,
  }
}

export async function waitForSolanaConfirmation(
  signature: string,
  blockhash: string,
  lastValidBlockHeight: number,
): Promise<'confirmed' | 'failed' | 'pending'> {
  try {
    const result = await connection().confirmTransaction(
      { signature, blockhash, lastValidBlockHeight },
      'confirmed',
    )
    return result.value.err ? 'failed' : 'confirmed'
  } catch {
    return 'pending'
  }
}

export async function solanaSignatureStatus(signature: string): Promise<'confirmed' | 'failed' | 'pending'> {
  try {
    const statuses = await connection().getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    })
    const info = statuses.value[0]
    if (!info) return 'pending'
    if (info.err) return 'failed'
    return info.confirmationStatus === 'confirmed' || info.confirmationStatus === 'finalized'
      ? 'confirmed'
      : 'pending'
  } catch {
    return 'pending'
  }
}
