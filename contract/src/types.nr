use aztec::{
    macros::notes::note,
    protocol::{
        address::AztecAddress,
        traits::{Deserialize, FromField, Packable, Serialize, ToField},
    },
};

#[derive(Deserialize, Eq, Serialize)]
#[note]
pub struct SalaryNote {
    pub amount:   u128,
    pub employer: AztecAddress,
}

impl Packable for SalaryNote {
    let N: u32 = 2;

    fn pack(self) -> [Field; Self::N] {
        [self.amount as Field, self.employer.to_field()]
    }

    fn unpack(packed: [Field; Self::N]) -> Self {
        Self { amount: packed[0] as u128, employer: AztecAddress::from_field(packed[1]) }
    }
}

#[derive(Deserialize, Eq, Serialize)]
pub struct BalanceInfo {
    pub total: u128,
    pub count: Field,
}

#[derive(Deserialize, Eq, Serialize)]
pub struct ChangeInfo {
    pub count:        u8,
    pub period_start: u64,
}
