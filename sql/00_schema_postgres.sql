-- ============================================================================
-- 00_schema_postgres.sql
-- Purpose : Normalized Star-Schema Data Warehouse DDL for PostgreSQL 16+
-- Tables  : dim_customers, fact_mrr_monthly, fact_onboarding_events,
--           fact_support_tickets, fact_ab_experiment
-- ============================================================================

DROP TABLE IF EXISTS fact_ab_experiment CASCADE;
DROP TABLE IF EXISTS fact_support_tickets CASCADE;
DROP TABLE IF EXISTS fact_onboarding_events CASCADE;
DROP TABLE IF EXISTS fact_mrr_monthly CASCADE;
DROP TABLE IF EXISTS dim_customers CASCADE;

CREATE TABLE dim_customers (
    customer_id          VARCHAR(20) PRIMARY KEY,
    company_name         VARCHAR(120) NOT NULL,
    signup_date          DATE NOT NULL,
    signup_month         DATE NOT NULL, -- Normalized to first day of month (YYYY-MM-01)
    region               VARCHAR(40) NOT NULL,
    industry             VARCHAR(60) NOT NULL,
    company_size         VARCHAR(20) NOT NULL,
    acquisition_channel  VARCHAR(40) NOT NULL,
    initial_plan         VARCHAR(20) NOT NULL,
    billing_cycle        VARCHAR(20) NOT NULL,
    cac_usd              NUMERIC(10, 2) NOT NULL CHECK (cac_usd >= 0),
    activated_7d         BOOLEAN NOT NULL
);

CREATE TABLE fact_mrr_monthly (
    invoice_id           VARCHAR(30) PRIMARY KEY,
    customer_id          VARCHAR(20) NOT NULL REFERENCES dim_customers(customer_id),
    billing_month        DATE NOT NULL, -- Normalized to first day of month (YYYY-MM-01)
    plan_tier            VARCHAR(20) NOT NULL,
    billing_cycle        VARCHAR(20) NOT NULL,
    mrr_usd              NUMERIC(10, 2) NOT NULL CHECK (mrr_usd >= 0),
    status               VARCHAR(20) NOT NULL CHECK (status IN ('active', 'churned')),
    expansion_usd        NUMERIC(10, 2) NOT NULL DEFAULT 0,
    contraction_usd      NUMERIC(10, 2) NOT NULL DEFAULT 0,
    seats                INTEGER NOT NULL CHECK (seats >= 1),
    active_days_30d      INTEGER NOT NULL CHECK (active_days_30d BETWEEN 0 AND 31),
    automations_run_30d  INTEGER NOT NULL CHECK (automations_run_30d >= 0),
    UNIQUE (customer_id, billing_month)
);

CREATE TABLE fact_onboarding_events (
    event_id             VARCHAR(30) PRIMARY KEY,
    customer_id          VARCHAR(20) NOT NULL REFERENCES dim_customers(customer_id),
    event_name           VARCHAR(50) NOT NULL,
    event_timestamp      TIMESTAMP NOT NULL,
    days_since_signup    INTEGER NOT NULL CHECK (days_since_signup >= 0)
);

CREATE TABLE fact_support_tickets (
    ticket_id            VARCHAR(30) PRIMARY KEY,
    customer_id          VARCHAR(20) NOT NULL REFERENCES dim_customers(customer_id),
    created_date         DATE NOT NULL,
    created_month        DATE NOT NULL, -- First day of ticket month
    category             VARCHAR(40) NOT NULL,
    priority             VARCHAR(20) NOT NULL,
    first_response_hours NUMERIC(6, 1) NOT NULL CHECK (first_response_hours >= 0),
    resolved             BOOLEAN NOT NULL,
    csat_score           SMALLINT NOT NULL CHECK (csat_score BETWEEN 1 AND 5)
);

CREATE TABLE fact_ab_experiment (
    assignment_id        VARCHAR(30) PRIMARY KEY,
    customer_id          VARCHAR(20) NOT NULL REFERENCES dim_customers(customer_id),
    experiment_name      VARCHAR(60) NOT NULL,
    variant              VARCHAR(20) NOT NULL CHECK (variant IN ('control', 'treatment')),
    assigned_date        DATE NOT NULL,
    plan_tier            VARCHAR(20) NOT NULL,
    acquisition_channel  VARCHAR(40) NOT NULL,
    activated_7d         BOOLEAN NOT NULL,
    retained_60d         BOOLEAN NOT NULL,
    mrr_60d              NUMERIC(10, 2) NOT NULL CHECK (mrr_60d >= 0)
);

CREATE INDEX idx_mrr_cust_month    ON fact_mrr_monthly(customer_id, billing_month);
CREATE INDEX idx_mrr_month_status  ON fact_mrr_monthly(billing_month, status);
CREATE INDEX idx_ev_cust_name      ON fact_onboarding_events(customer_id, event_name);
CREATE INDEX idx_tix_cust_month    ON fact_support_tickets(customer_id, created_month);
CREATE INDEX idx_ab_variant_plan   ON fact_ab_experiment(variant, plan_tier);
