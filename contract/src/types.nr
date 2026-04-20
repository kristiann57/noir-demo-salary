use aztec::{
    macros::notes::note,
    protocol::{
        address::AztecAddress,
        traits::{Deserialize, FromField, Packable, Serialize, ToField},
    },
};

// A single salary payment issued by an employer to an employee.
// Multiple notes can accumulate; only the employee (owner) can nullify them.
#[derive(Deserialize, Eq, Serialize)]
#[note]
pub struct SalaryNote {
    pub amount:   Field,        // salary amount issued
    pub employer: AztecAddress, // who issued this note (informational)
}

impl Packable for SalaryNote {
    let N: u32 = 2;

    fn pack(self) -> [Field; Self::N] {
        [self.amount, self.employer.to_field()]
    }

    fn unpack(packed: [Field; Self::N]) -> Self {
        Self { amount: packed[0], employer: AztecAddress::from_field(packed[1]) }
    }
}

// Returned by get_pending_balance: sum of unclaimed salary and note count.
#[derive(Deserialize, Eq, Serialize)]
pub struct BalanceInfo {
    pub total: Field,
    pub count: Field,
}
