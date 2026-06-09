CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    tenant_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE services (
    id BIGSERIAL PRIMARY KEY,
    owner_user_id BIGINT REFERENCES users(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    last_signal_received_at TIMESTAMPTZ,
    registered_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, name)
);

CREATE TABLE api_keys (
    id BIGSERIAL PRIMARY KEY,
    service_id BIGINT REFERENCES services(id) ON DELETE CASCADE,
    tenant_id BIGINT NOT NULL,
    key_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);
CREATE INDEX api_keys_hash_idx ON api_keys(key_hash) WHERE revoked_at IS NULL;

CREATE TABLE alert_rules (
    id BIGSERIAL PRIMARY KEY,
    service_id BIGINT REFERENCES services(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    name TEXT NOT NULL,
    metric TEXT NOT NULL CHECK (metric IN ('latency','error_rate','error_count')),
    rule_type TEXT NOT NULL CHECK (rule_type IN ('STATIC','SPIKE')),
    thresholds JSONB NOT NULL,            -- {"LOW":50,"MED":200,"HIGH":500}
    window_minutes INT NOT NULL,
    cooldown_minutes INT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE alerts (
    id BIGSERIAL PRIMARY KEY,
    rule_id BIGINT REFERENCES alert_rules(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    service TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('LOW','MED','HIGH')),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','ESCALATED')),
    created_at BIGINT NOT NULL,            -- epoch ms
    summary TEXT NOT NULL,
    UNIQUE (rule_id, created_at)            -- idempotency
);
CREATE INDEX alerts_status_idx ON alerts(tenant_id, status, created_at DESC);

CREATE TABLE saved_metrics (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    name TEXT NOT NULL,
    metric TEXT NOT NULL,
    field TEXT NOT NULL,
    group_by JSONB NOT NULL,
    time_range JSONB,
    filters JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
