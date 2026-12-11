import { Buffer } from 'buffer'
import {
  PublicKey,
  SystemProgram,
  TransactionInstruction,
} from '@solana/web3.js'

/**
 * Minimal SPL Token and Associated Token Account program bindings.
 *
 * Using three small instruction encoders directly keeps the wallet off the
 * `@solana/spl-token` dependency tree, which pulls in `bigint-buffer` and a
 * high-severity advisory. The encodings are fixed by the on-chain programs:
 *
 *   - Associated Token Account: empty data creates the account.
 *   - SPL Token TransferChecked: u8 discriminator 12, u64 LE amount, u8 decimals.
 *
 * The builders were verified byte-for-byte against @solana/spl-token 0.4.15.
 */

export const SOLANA_TOKEN_PROGRAM_ID = new PublicKey(
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
)

export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
)

/** Derive the canonical associated token account for `owner` and `mint`. */
export function associatedTokenAddress(mint: PublicKey, owner: PublicKey): PublicKey {
  const [address] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), SOLANA_TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  )
  return address
}

/** Create the canonical token account for `owner` when it does not exist yet. */
export function createAssociatedTokenAccountInstruction(
  payer: PublicKey,
  destination: PublicKey,
  owner: PublicKey,
  mint: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    programId: ASSOCIATED_TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: destination, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: false },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: SOLANA_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: Buffer.alloc(0),
  })
}

/**
 * TransferChecked verifies the mint and decimals on-chain, so a wrong token
 * program or mint cannot silently move a different asset.
 */
export function createTransferCheckedInstruction(
  source: PublicKey,
  mint: PublicKey,
  destination: PublicKey,
  owner: PublicKey,
  amount: bigint,
  decimals: number,
): TransactionInstruction {
  if (amount < 0n || amount > 0xffff_ffff_ffff_ffffn) {
    throw new Error('SPL token amount is outside the u64 range.')
  }
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
    throw new Error('Invalid SPL token decimals.')
  }
  const data = Buffer.alloc(10)
  data.writeUInt8(12, 0)
  data.writeBigUInt64LE(amount, 1)
  data.writeUInt8(decimals, 9)
  return new TransactionInstruction({
    programId: SOLANA_TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: source, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: destination, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data,
  })
}
