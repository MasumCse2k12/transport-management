-- =====================================================================
-- Ayon Transport — initial schema
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS btree_gist;   -- needed for the double-booking exclusion constraint

-- ---------- Admin / staff users ----------
CREATE TABLE admin_users (
    id            BIGSERIAL PRIMARY KEY,
    full_name     VARCHAR(120) NOT NULL,
    phone         VARCHAR(15)  NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'OWNER' CHECK (role IN ('OWNER', 'MANAGER')),
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- Pricing per vehicle category ----------
CREATE TABLE pricing_rules (
    id             BIGSERIAL PRIMARY KEY,
    vehicle_type   VARCHAR(30)   NOT NULL UNIQUE,
    base_fare      NUMERIC(10,2) NOT NULL CHECK (base_fare >= 0),
    per_km_rate    NUMERIC(10,2) NOT NULL CHECK (per_km_rate >= 0),
    per_hour_wait  NUMERIC(10,2) NOT NULL CHECK (per_hour_wait >= 0),
    minimum_fare   NUMERIC(10,2) NOT NULL CHECK (minimum_fare >= 0),
    labour_charge  NUMERIC(10,2) NOT NULL DEFAULT 0, -- per helper/loader
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ---------- Fleet ----------
CREATE TABLE vehicles (
    id                 BIGSERIAL PRIMARY KEY,
    registration_no    VARCHAR(30)  NOT NULL UNIQUE,      -- e.g. "Narail-Ma-11-2345"
    vehicle_type       VARCHAR(30)  NOT NULL REFERENCES pricing_rules (vehicle_type),
    model              VARCHAR(80)  NOT NULL,              -- e.g. "Foton Aumark"
    capacity_kg        INT          NOT NULL CHECK (capacity_kg > 0),
    bed_length_ft      NUMERIC(4,1),
    covered            BOOLEAN      NOT NULL DEFAULT FALSE,
    image_url          VARCHAR(500),
    status             VARCHAR(20)  NOT NULL DEFAULT 'AVAILABLE'
                       CHECK (status IN ('AVAILABLE', 'MAINTENANCE', 'INACTIVE')),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_vehicles_type_status ON vehicles (vehicle_type, status);

CREATE TABLE drivers (
    id              BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(120) NOT NULL,
    phone           VARCHAR(15)  NOT NULL UNIQUE,
    license_no      VARCHAR(40)  NOT NULL UNIQUE,
    nid_no          VARCHAR(20),
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- Customers (phone = identity; no password for rural UX) ----------
CREATE TABLE customers (
    id          BIGSERIAL PRIMARY KEY,
    full_name   VARCHAR(120) NOT NULL,
    phone       VARCHAR(15)  NOT NULL UNIQUE,
    address     VARCHAR(300),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- Bookings ----------
CREATE TABLE bookings (
    id                 BIGSERIAL PRIMARY KEY,
    booking_code       VARCHAR(12)   NOT NULL UNIQUE,     -- human friendly, e.g. AYN-7KQ2PX
    customer_id        BIGINT        NOT NULL REFERENCES customers (id),
    vehicle_type       VARCHAR(30)   NOT NULL REFERENCES pricing_rules (vehicle_type),
    vehicle_id         BIGINT        REFERENCES vehicles (id),
    driver_id          BIGINT        REFERENCES drivers (id),
    pickup_address     VARCHAR(300)  NOT NULL,
    drop_address       VARCHAR(300)  NOT NULL,
    goods_description  VARCHAR(300),
    scheduled_at       TIMESTAMPTZ   NOT NULL,
    estimated_end_at   TIMESTAMPTZ   NOT NULL,
    estimated_km       NUMERIC(7,1)  NOT NULL CHECK (estimated_km > 0),
    labour_count       SMALLINT      NOT NULL DEFAULT 0 CHECK (labour_count BETWEEN 0 AND 10),
    estimated_fare     NUMERIC(10,2) NOT NULL,
    final_fare         NUMERIC(10,2),
    status             VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING','CONFIRMED','ASSIGNED','IN_PROGRESS','COMPLETED','CANCELLED')),
    cancel_reason      VARCHAR(300),
    customer_note      VARCHAR(500),
    version            BIGINT        NOT NULL DEFAULT 0,  -- optimistic locking
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (estimated_end_at > scheduled_at),

    -- A vehicle can never be double-booked for overlapping time windows.
    CONSTRAINT no_vehicle_overlap EXCLUDE USING gist (
        vehicle_id WITH =,
        tstzrange(scheduled_at, estimated_end_at, '[)') WITH &&
    ) WHERE (vehicle_id IS NOT NULL AND status IN ('ASSIGNED', 'IN_PROGRESS'))
);
CREATE INDEX idx_bookings_status_scheduled ON bookings (status, scheduled_at);
CREATE INDEX idx_bookings_customer ON bookings (customer_id);
CREATE INDEX idx_bookings_scheduled ON bookings (scheduled_at);

CREATE TABLE booking_status_history (
    id           BIGSERIAL PRIMARY KEY,
    booking_id   BIGINT       NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
    from_status  VARCHAR(20),
    to_status    VARCHAR(20)  NOT NULL,
    note         VARCHAR(300),
    changed_by   VARCHAR(120) NOT NULL,     -- 'CUSTOMER' or admin phone
    changed_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_bsh_booking ON booking_status_history (booking_id, changed_at);

-- ---------- Payments (cash, or manual bKash/Nagad send-money with TrxID) ----------
CREATE TABLE payments (
    id              BIGSERIAL PRIMARY KEY,
    booking_id      BIGINT        NOT NULL REFERENCES bookings (id),
    method          VARCHAR(10)   NOT NULL CHECK (method IN ('CASH','BKASH','NAGAD')),
    amount          NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    transaction_id  VARCHAR(40),
    sender_number   VARCHAR(15),
    status          VARCHAR(10)   NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','VERIFIED','REJECTED')),
    verified_by     VARCHAR(120),
    verified_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (method = 'CASH' OR transaction_id IS NOT NULL)
);
CREATE UNIQUE INDEX uq_payments_method_trx ON payments (method, transaction_id) WHERE transaction_id IS NOT NULL;
CREATE INDEX idx_payments_booking ON payments (booking_id);
CREATE INDEX idx_payments_status ON payments (status);
