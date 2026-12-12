-- ============================================================================
-- 01_mrr_waterfall_and_nrr.sql (PostgreSQL)
-- Purpose : Monthly Recurring Revenue (MRR) Waterfall, Logo Churn, GRR & NRR
-- Skills  : Multi-step CTEs, LAG() Window Functions, FILTER (WHERE ...)
-- ============================================================================

WITH customer_mrr_lags AS (
    SELECT
        m.customer_id,
        m.billing_month,
        c.signup_month,
        m.mrr_usd,
        m.status,
        m.expansion_usd,
        m.contraction_usd,
        LAG(m.mrr_usd, 1, 0.00) OVER (
            PARTITION BY m.customer_id
            ORDER BY m.billing_month
        ) AS prev_mrr_usd
    FROM fact_mrr_monthly m
    JOIN dim_customers c ON m.customer_id = c.customer_id
),
monthly_components AS (
    SELECT
        billing_month,
        COUNT(*) FILTER (WHERE status = 'active') AS active_customers,
        COUNT(*) FILTER (WHERE billing_month = signup_month AND status = 'active') AS new_customers,
        COUNT(*) FILTER (WHERE status = 'churned') AS churned_customers,
        ROUND(COALESCE(SUM(mrr_usd) FILTER (WHERE status = 'active'), 0)::NUMERIC, 2) AS ending_mrr,
        ROUND(COALESCE(SUM(mrr_usd) FILTER (WHERE billing_month = signup_month AND status = 'active'), 0)::NUMERIC, 2) AS new_mrr,
        ROUND(COALESCE(SUM(expansion_usd) FILTER (WHERE status = 'active'), 0)::NUMERIC, 2) AS expansion_mrr,
        ROUND(COALESCE(SUM(contraction_usd) FILTER (WHERE status = 'active'), 0)::NUMERIC, 2) AS contraction_mrr,
        ROUND(COALESCE(SUM(prev_mrr_usd) FILTER (WHERE status = 'churned'), 0)::NUMERIC, 2) AS churned_mrr
    FROM customer_mrr_lags
    GROUP BY billing_month
),
waterfall AS (
    SELECT
        billing_month,
        active_customers,
        new_customers,
        churned_customers,
        LAG(active_customers, 1, 0) OVER (ORDER BY billing_month) AS starting_customers,
        LAG(ending_mrr, 1, 0.00) OVER (ORDER BY billing_month) AS starting_mrr,
        new_mrr,
        expansion_mrr,
        contraction_mrr,
        churned_mrr,
        ending_mrr
    FROM monthly_components
)
SELECT
    TO_CHAR(billing_month, 'YYYY-MM') AS billing_month,
    starting_customers,
    new_customers,
    churned_customers,
    active_customers AS ending_customers,
    ROUND(starting_mrr::NUMERIC, 2) AS starting_mrr,
    new_mrr,
    expansion_mrr,
    contraction_mrr,
    churned_mrr,
    ending_mrr,
    ROUND((ending_mrr - starting_mrr)::NUMERIC, 2) AS net_new_mrr,
    ROUND((ending_mrr * 12.0)::NUMERIC, 2) AS annualized_arr,
    ROUND(
        COALESCE(100.0 * churned_customers / NULLIF(starting_customers, 0), 0.0)::NUMERIC,
        2
    ) AS monthly_logo_churn_pct,
    ROUND(
        COALESCE(100.0 * (starting_mrr - contraction_mrr - churned_mrr) / NULLIF(starting_mrr, 0), 100.0)::NUMERIC,
        2
    ) AS grr_pct,
    ROUND(
        COALESCE(100.0 * (starting_mrr + expansion_mrr - contraction_mrr - churned_mrr) / NULLIF(starting_mrr, 0), 100.0)::NUMERIC,
        2
    ) AS nrr_pct
FROM waterfall
ORDER BY billing_month;
