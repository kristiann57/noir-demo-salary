mod types;
use types::{BalanceInfo, ChangeInfo, SalaryNote};

use aztec::macros::aztec;

#[aztec]
pub contract ShieldedPayroll {
    use aztec::{
        macros::{
            functions::{external, initializer, only_self},
            storage::storage,
        },
        messages::message_delivery::MessageDelivery,
        note::{note_getter_options::NoteGetterOptions, note_viewer_options::NoteViewerOptions},
        protocol::address::AztecAddress,
        state_vars::{Map, Owned, PrivateSet, PublicImmutable, PublicMutable},
    };

    use token::Token;

    use crate::{BalanceInfo, ChangeInfo, SalaryNote};

    global YEAR_IN_SECONDS: u64 = 31_536_000;
    global MAX_PREF_CHANGES: u8 = 6;

    #[storage]
    struct Storage<Context> {
        salaries:       Owned<PrivateSet<SalaryNote, Context>, Context>,
        token:          PublicImmutable<AztecAddress, Context>,
        preferences:    Map<AztecAddress, PublicMutable<bool, Context>, Context>,
        change_counts:  Map<AztecAddress, PublicMutable<u8, Context>, Context>,
        change_periods: Map<AztecAddress, PublicMutable<u64, Context>, Context>,
    }

    // -------------------------------------------------------------------------
    // Initializer
    // -------------------------------------------------------------------------

    #[external("public")]
    #[initializer]
    fn constructor(token_address: AztecAddress) {
        self.storage.token.initialize(token_address);
    }

    // -------------------------------------------------------------------------
    // Employee: set payment preference (public, rate-limited to 6/year)
    // -------------------------------------------------------------------------

    #[external("public")]
    fn set_preference(prefer_token: bool) {
        let employee = self.msg_sender();
        let now = self.context.timestamp();

        let count = self.storage.change_counts.at(employee).read();
        let period_start = self.storage.change_periods.at(employee).read();

        let (effective_count, effective_start): (u8, u64) = if now - period_start
            > YEAR_IN_SECONDS
        {
            (0, now)
        } else {
            (count, period_start)
        };

        assert(effective_count < MAX_PREF_CHANGES, "Preference change limit reached (6 per year)");

        self.storage.change_counts.at(employee).write(effective_count + 1);
        self.storage.change_periods.at(employee).write(effective_start);
        self.storage.preferences.at(employee).write(prefer_token);
    }

    // -------------------------------------------------------------------------
    // Employer: pay as salary note (NOTE mode)
    // Enqueues a public assertion that reverts the whole tx if employee prefers TOKEN.
    // -------------------------------------------------------------------------

    #[external("private")]
    fn pay_salary_as_note(employee: AztecAddress, amount: u128) {
        assert(amount > 0, "amount must be positive");
        let employer = self.msg_sender();

        // On-chain enforcement: tx reverts if employee's stored preference is TOKEN
        self.enqueue_self._assert_note_mode(employee);

        let note = SalaryNote { amount, employer };
        self
            .storage
            .salaries
            .at(employee)
            .insert(note)
            .deliver(MessageDelivery.ONCHAIN_CONSTRAINED);
    }

    // -------------------------------------------------------------------------
    // Employer: pay via direct token transfer (TOKEN mode)
    // Requires employer to have pre-created an authwit for this payroll contract.
    // Enqueues a public assertion that reverts if employee prefers NOTE.
    // -------------------------------------------------------------------------

    #[external("private")]
    fn pay_salary_as_token(employee: AztecAddress, amount: u128, token_nonce: Field) {
        assert(amount > 0, "amount must be positive");
        let employer = self.msg_sender();

        // On-chain enforcement: tx reverts if employee's stored preference is NOTE
        self.enqueue_self._assert_token_mode(employee);

        let token_addr = self.storage.token.read();
        Token::at(token_addr)
            .transfer_in_private(employer, employee, amount, token_nonce)
            .call(self.context);
    }

    // -------------------------------------------------------------------------
    // Internal public helpers -- enforces preference on-chain
    // -------------------------------------------------------------------------

    #[only_self]
    #[external("public")]
    fn _assert_note_mode(employee: AztecAddress) {
        assert(
            !self.storage.preferences.at(employee).read(),
            "Employee prefers TOKEN transfers -- use pay_salary_as_token",
        );
    }

    #[only_self]
    #[external("public")]
    fn _assert_token_mode(employee: AztecAddress) {
        assert(
            self.storage.preferences.at(employee).read(),
            "Employee prefers NOTE transfers -- use pay_salary_as_note",
        );
    }

    // -------------------------------------------------------------------------
    // Employee: claim all pending salary notes (NOTE mode)
    // -------------------------------------------------------------------------

    #[external("private")]
    fn claim_salary() {
        let employee = self.msg_sender();
        let options = NoteGetterOptions::new();
        let _notes = self.storage.salaries.at(employee).pop_notes(options);
    }

    // -------------------------------------------------------------------------
    // Utility reads
    // -------------------------------------------------------------------------

    #[external("utility")]
    unconstrained fn get_pending_balance(owner: AztecAddress) -> BalanceInfo {
        let options = NoteViewerOptions::new();
        let notes = self.storage.salaries.at(owner).view_notes(options);
        let mut total: u128 = 0;
        for i in 0..notes.max_len() {
            if i < notes.len() {
                total += notes.get_unchecked(i).amount;
            }
        }
        BalanceInfo { total, count: notes.len() as Field }
    }

    #[external("utility")]
    unconstrained fn get_preference(employee: AztecAddress) -> bool {
        self.storage.preferences.at(employee).read()
    }

    #[external("utility")]
    unconstrained fn get_change_info(employee: AztecAddress) -> ChangeInfo {
        ChangeInfo {
            count: self.storage.change_counts.at(employee).read(),
            period_start: self.storage.change_periods.at(employee).read(),
        }
    }
}
