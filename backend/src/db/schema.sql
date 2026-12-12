-- SakhiSetu Production PostgreSQL Schema (ACID + Concurrency Safe)

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(20) PRIMARY KEY,
    role VARCHAR(16) NOT NULL CHECK (role IN ('sakhi', 'leader', 'buyer', 'seller')),
    name VARCHAR(150) NOT NULL,
    phone_number VARCHAR(15) NOT NULL,
    email_id VARCHAR(150),
    address TEXT NOT NULL,
    pincode VARCHAR(6) NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shg_groups (
    gid VARCHAR(20) PRIMARY KEY,
    group_name VARCHAR(180) NOT NULL,
    group_work TEXT NOT NULL,
    leader_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    category VARCHAR(20) NOT NULL DEFAULT 'service' CHECK (category IN ('service', 'product')),
    cover_image_url TEXT,
    per_person_daily_wage NUMERIC(10,2) NOT NULL DEFAULT 0,
    margin_percent NUMERIC(5,2) NOT NULL DEFAULT 20,
    travel_expense NUMERIC(10,2) NOT NULL DEFAULT 0,
    initial_payment_percent NUMERIC(5,2) NOT NULL DEFAULT 30,
    upi_id VARCHAR(120),
    upi_qr_url TEXT,
    happiness_score NUMERIC(3,2) NOT NULL DEFAULT 0,
    total_ratings INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sakhi_profiles (
    user_id VARCHAR(20) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    work TEXT NOT NULL,
    work_duration VARCHAR(64) NOT NULL,
    happiness_score NUMERIC(3,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS seller_profiles (
    user_id VARCHAR(20) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    materials_type VARCHAR(16) NOT NULL CHECK (materials_type IN ('excel', 'gsheet')),
    materials_source TEXT NOT NULL,
    rating NUMERIC(3,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
    order_id VARCHAR(24) PRIMARY KEY,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    buyer_id VARCHAR(20) REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    task_type VARCHAR(120) NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    booked_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
    workers_booked INT NOT NULL DEFAULT 1,
    notes TEXT,
    material_cost NUMERIC(10,2) NOT NULL DEFAULT 0,
    labour_cost NUMERIC(10,2) NOT NULL DEFAULT 0,
    margin_percent NUMERIC(5,2) NOT NULL DEFAULT 20,
    unit_quote NUMERIC(10,2) NOT NULL DEFAULT 0,
    total_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    initial_payment_percent NUMERIC(5,2) NOT NULL DEFAULT 30,
    initial_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    remaining_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
    initial_payment_utr VARCHAR(64),
    initial_payment_status VARCHAR(24) NOT NULL DEFAULT 'locked' CHECK (initial_payment_status IN ('locked', 'pending', 'submitted', 'verified')),
    final_payment_utr VARCHAR(64),
    final_payment_status VARCHAR(24) NOT NULL DEFAULT 'locked' CHECK (final_payment_status IN ('locked', 'pending', 'submitted', 'verified')),
    delivery_status VARCHAR(32) NOT NULL DEFAULT 'not_started' CHECK (delivery_status IN ('not_started', 'scheduled', 'in_progress', 'quality_checked', 'completed', 'delivered')),
    buyer_rating NUMERIC(3,2),
    idempotency_key VARCHAR(64) UNIQUE,
    status VARCHAR(32) NOT NULL DEFAULT 'pending_leader_review',
    qc_passed BOOLEAN NOT NULL DEFAULT FALSE,
    qc_checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
    raw_material_triggered BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shg_unavailable_dates (
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    unavailable_date DATE NOT NULL,
    reason VARCHAR(32) NOT NULL CHECK (reason IN ('leader_blocked', 'order_booked')),
    order_id VARCHAR(24) REFERENCES orders(order_id) ON DELETE SET NULL,
    PRIMARY KEY (gid, unavailable_date)
);

CREATE TABLE IF NOT EXISTS sakhi_current_status (
    user_id VARCHAR(20) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    current_task_id VARCHAR(24) REFERENCES orders(order_id) ON DELETE SET NULL,
    assigned_units INT NOT NULL DEFAULT 0,
    completed_units INT NOT NULL DEFAULT 0,
    percent_completed NUMERIC(5,2) NOT NULL DEFAULT 0,
    sharing BOOLEAN NOT NULL DEFAULT FALSE,
    remaining_duration VARCHAR(64) DEFAULT '—',
    last_update_channel VARCHAR(20) NOT NULL DEFAULT 'App',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS work_sharing (
    share_id SERIAL PRIMARY KEY,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    from_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    to_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    shared_task_id VARCHAR(24) NOT NULL REFERENCES orders(order_id) ON DELETE RESTRICT,
    amount_of_work_shared INT NOT NULL CHECK (amount_of_work_shared > 0),
    money_value_of_share NUMERIC(10,2) NOT NULL CHECK (money_value_of_share >= 0),
    percent_task_completed NUMERIC(5,2) NOT NULL DEFAULT 0,
    idempotency_key VARCHAR(64) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS votes (
    vote_id VARCHAR(24) PRIMARY KEY,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    order_id VARCHAR(24) REFERENCES orders(order_id) ON DELETE SET NULL,
    vote_type VARCHAR(24) NOT NULL CHECK (vote_type IN ('order_accept', 'payout_release')),
    question TEXT NOT NULL,
    language VARCHAR(24) NOT NULL DEFAULT 'en',
    status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'passed', 'rejected', 'closed')),
    created_by VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vote_responses (
    vote_id VARCHAR(24) NOT NULL REFERENCES votes(vote_id) ON DELETE CASCADE,
    user_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    choice VARCHAR(8) CHECK (choice IN ('YES', 'NO')),
    channel VARCHAR(12) NOT NULL DEFAULT 'App' CHECK (channel IN ('App', 'IVR')),
    call_status VARCHAR(32) NOT NULL DEFAULT 'answered',
    voted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (vote_id, user_id)
);

CREATE TABLE IF NOT EXISTS sakhi_history (
    history_id SERIAL PRIMARY KEY,
    user_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    task_id VARCHAR(24) NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    task_type VARCHAR(120) NOT NULL,
    happiness_score NUMERIC(3,2) NOT NULL DEFAULT 0,
    time_taken VARCHAR(64) DEFAULT '—',
    money_earned NUMERIC(10,2) NOT NULL DEFAULT 0,
    payment_status VARCHAR(24) NOT NULL DEFAULT 'pending',
    vote VARCHAR(16) DEFAULT '—',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, task_id)
);

CREATE TABLE IF NOT EXISTS payout_batches (
    batch_id VARCHAR(24) PRIMARY KEY,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    order_id VARCHAR(24) REFERENCES orders(order_id) ON DELETE SET NULL,
    split_policy VARCHAR(20) NOT NULL CHECK (split_policy IN ('piece_rate', 'equal')),
    total_pool NUMERIC(12,2) NOT NULL DEFAULT 0,
    vote_id VARCHAR(24) REFERENCES votes(vote_id) ON DELETE SET NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'voting', 'released')),
    idempotency_key VARCHAR(64) UNIQUE NOT NULL,
    created_by VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    released_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ledger_transactions (
    tx_id SERIAL PRIMARY KEY,
    batch_id VARCHAR(24) NOT NULL REFERENCES payout_batches(batch_id) ON DELETE CASCADE,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    user_id VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    gross_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    shared_out_deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
    shared_in_credit NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_payable NUMERIC(12,2) NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'pending',
    disbursement_status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (disbursement_status IN ('pending', 'sent_by_leader', 'received_by_sakhi')),
    sent_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ,
    idempotency_key VARCHAR(64) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS spoken_minutes (
    minute_id SERIAL PRIMARY KEY,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    transcript TEXT NOT NULL,
    language VARCHAR(24) NOT NULL DEFAULT 'Hindi',
    discard_raw_audio BOOLEAN NOT NULL DEFAULT TRUE,
    created_by VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS broadcast_messages (
    broadcast_id SERIAL PRIMARY KEY,
    gid VARCHAR(20) NOT NULL REFERENCES shg_groups(gid) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    message TEXT NOT NULL,
    channel VARCHAR(48) NOT NULL DEFAULT 'SMS + Voice',
    target_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sakhi_profiles_gid ON sakhi_profiles(gid);
CREATE INDEX IF NOT EXISTS idx_orders_gid ON orders(gid);
CREATE INDEX IF NOT EXISTS idx_orders_buyer_id ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_work_sharing_gid ON work_sharing(gid);
CREATE INDEX IF NOT EXISTS idx_votes_gid ON votes(gid);
CREATE INDEX IF NOT EXISTS idx_payout_batches_gid ON payout_batches(gid);
CREATE INDEX IF NOT EXISTS idx_ledger_tx_user_id ON ledger_transactions(user_id);
