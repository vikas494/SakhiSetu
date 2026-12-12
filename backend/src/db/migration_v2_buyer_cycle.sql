-- SakhiSetu Idempotent Migration v2: End-to-End Buyer, Leader & Sakhi Order/Payment/Payout Lifecycle
-- Safe to run multiple times in Neon PostgreSQL without dropping existing data.

-- 1. Alter shg_groups with category, cover image, pricing, UPI & rating columns
ALTER TABLE shg_groups
    ADD COLUMN IF NOT EXISTS category VARCHAR(20) NOT NULL DEFAULT 'service',
    ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
    ADD COLUMN IF NOT EXISTS per_person_daily_wage NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS margin_percent NUMERIC(5,2) NOT NULL DEFAULT 20,
    ADD COLUMN IF NOT EXISTS travel_expense NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS initial_payment_percent NUMERIC(5,2) NOT NULL DEFAULT 30,
    ADD COLUMN IF NOT EXISTS upi_id VARCHAR(120),
    ADD COLUMN IF NOT EXISTS upi_qr_url TEXT,
    ADD COLUMN IF NOT EXISTS happiness_score NUMERIC(3,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_ratings INT NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'shg_groups_category_check'
    ) THEN
        ALTER TABLE shg_groups
            ADD CONSTRAINT shg_groups_category_check CHECK (category IN ('service', 'product'));
    END IF;
END $$;

-- 2. Create shg_unavailable_dates table (DB-level double-booking guard)
CREATE TABLE IF NOT EXISTS shg_unavailable_dates (
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    unavailable_date DATE NOT NULL,
    reason VARCHAR(32) NOT NULL CHECK (reason IN ('leader_blocked', 'order_booked')),
    order_id VARCHAR(24) REFERENCES orders(order_id) ON DELETE SET NULL,
    PRIMARY KEY (gid, unavailable_date)
);

-- 3. Alter orders with service-booking, two-stage payment, delivery & rating columns
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS booked_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS workers_booked INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS total_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS initial_payment_percent NUMERIC(5,2) NOT NULL DEFAULT 30,
    ADD COLUMN IF NOT EXISTS initial_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS remaining_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS initial_payment_utr VARCHAR(64),
    ADD COLUMN IF NOT EXISTS initial_payment_status VARCHAR(24) NOT NULL DEFAULT 'locked',
    ADD COLUMN IF NOT EXISTS final_payment_utr VARCHAR(64),
    ADD COLUMN IF NOT EXISTS final_payment_status VARCHAR(24) NOT NULL DEFAULT 'locked',
    ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(32) NOT NULL DEFAULT 'not_started',
    ADD COLUMN IF NOT EXISTS buyer_rating NUMERIC(3,2),
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(64);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'orders_idempotency_key_unique'
    ) THEN
        ALTER TABLE orders
            ADD CONSTRAINT orders_idempotency_key_unique UNIQUE (idempotency_key);
    END IF;
END $$;

-- 4. Alter ledger_transactions for Leader disbursement & Sakhi receipt confirmation
ALTER TABLE ledger_transactions
    ADD COLUMN IF NOT EXISTS disbursement_status VARCHAR(24) NOT NULL DEFAULT 'pending',
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ledger_tx_disbursement_status_check'
    ) THEN
        ALTER TABLE ledger_transactions
            ADD CONSTRAINT ledger_tx_disbursement_status_check
            CHECK (disbursement_status IN ('pending', 'sent_by_leader', 'received_by_sakhi'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_orders_buyer_id ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_ledger_tx_user_id ON ledger_transactions(user_id);
