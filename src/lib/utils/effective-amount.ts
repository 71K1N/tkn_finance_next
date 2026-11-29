import type { Transaction } from "@/lib/types/transaction";

/** The amount that actually moved, falling back to `amount` when the API doesn't send `effective_amount`. */
export function effectiveAmount(transaction: Pick<Transaction, "amount" | "effective_amount">): number {
    return transaction.effective_amount ?? transaction.amount;
}

/** True when a paid transaction moved a different amount than planned. */
export function hasPaidDivergence(
    transaction: Pick<Transaction, "amount" | "effective_amount" | "payment_date">,
): boolean {
    return !!transaction.payment_date && effectiveAmount(transaction) !== transaction.amount;
}
