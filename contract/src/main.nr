mod types;
use types::{BalanceInfo, SalaryNote};

use aztec::macros::aztec;

#[aztec]
pub contract ShieldedPayroll {
    use aztec::{
        macros::{functions::external, storage::storage},
        messages::message_delivery::MessageDelivery,
        note::{
            note_getter_options::NoteGetterOptions,
            note_viewer_options::NoteViewerOptions,
        },
        protocol::address::AztecAddress,
        state_vars::{Owned, PrivateSet},
    };

    use crate::{BalanceInfo, SalaryNote};

    #[storage]
    struct Storage<Context> {
        salaries: Owned<PrivateSet<SalaryNote, Context>, Context>,
    }

    // Employer issues a salary note to an employee.
    // The note is encrypted for the employee -- only they can decrypt and claim it.
    // Notes accumulate: calling this multiple times stacks unclaimed balances.
    #[external("private")]
    fn pay_salary(employee: AztecAddress, amount: Field) {
        assert(amount as u128 > 0, "amount must be positive");
        let employer = self.msg_sender();
        let note = SalaryNote { amount, employer };
        self
            .storage
            .salaries
            .at(employee)
            .insert(note)
            .deliver(MessageDelivery.ONCHAIN_CONSTRAINED);
    }

    // Employee claims all pending salary notes, nullifying each one.
    // Only the caller (employee) can do this -- nullification requires their key.
    #[external("private")]
    fn claim_salary() {
        let employee = self.msg_sender();
        let options = NoteGetterOptions::new();
        let _notes = self.storage.salaries.at(employee).pop_notes(options);
    }

    // Returns total unclaimed salary and note count for a given owner.
    // Unconstrained -- reads from PXE without generating proofs.
    #[external("utility")]
    unconstrained fn get_pending_balance(owner: AztecAddress) -> BalanceInfo {
        let options = NoteViewerOptions::new();
        let notes = self.storage.salaries.at(owner).view_notes(options);
        let mut total: Field = 0;
        for i in 0..notes.max_len() {
            if i < notes.len() {
                total += notes.get_unchecked(i).amount;
            }
        }
        BalanceInfo { total, count: notes.len() as Field }
    }
}
