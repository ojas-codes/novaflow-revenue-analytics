-- ============================================================================
-- 03_churn_driver_diagnostics.sql (PostgreSQL)
-- Purpose : Multi-Dimensional Churn & Unit Economics Diagnostics by Channel
-- Skills  : Multi-table Joins, FILTER Clauses, SaaS Unit Economics (LTV:CAC)
-- ============================================================================

WITH customer_lifecycle AS (
    SELECT
        c.customer_id,
        c.acquisition_channel,
        c.initial_plan,
        c.billing_cycle,
        c.region,
        c.activated_7d,
        c.cac_usd,
        COUNT(*) FILTER (WHERE m.status = 'active') AS active_months,
        BOOL_OR(m.status = 'churned') AS ever_churned,
        ROUND(COALESCE(SUM(m.mrr_usd) FILTER (WHERE m.status = 'active'), 0)::NUMERIC, 2) AS realized_revenue_usd,
        ROUND(AVG(m.mrr_usd) FILTER (WHERE m.status = 'active')::NUMERIC, 2) AS avg_mrr_usd,
        ROUND(SUM(m.expansion_usd)::NUMERIC, 2) AS total_expansion_usd
    FROM dim_customers c
    JOIN fact_mrr_monthly m ON c.customer_id = m.customer_id
    GROUP BY
        c.customer_id, c.acquisition_channel, c.initial_plan,
        c.billing_cycle, c.region, c.activated_7d, c.cac_usd
),
channel_rollup AS (
    SELECT
        acquisition_channel,
        COUNT(*) AS total_customers,
        AVG(CASE WHEN activated_7d THEN 1.0 ELSE 0.0 END) AS activation_rate,
        AVG(cac_usd) AS avg_cac_usd,
        AVG(avg_mrr_usd) AS avg_arpa_usd,
        SUM(CASE WHEN ever_churned THEN 1 ELSE 0 END)::NUMERIC / NULLIF(SUM(active_months), 0) AS monthly_churn_rate,
        AVG(CASE WHEN ever_churned THEN 1.0 ELSE 0.0 END) AS cumulative_churn_rate,
        SUM(realized_revenue_usd) AS total_realized_revenue_usd
    FROM customer_lifecycle
    GROUP BY acquisition_channel
)
SELECT
    acquisition_channel,
    total_customers,
    ROUND((100.0 * activation_rate)::NUMERIC, 2) AS activation_rate_pct,
    ROUND(avg_cac_usd::NUMERIC, 2) AS avg_cac_usd,
    ROUND(avg_arpa_usd::NUMERIC, 2) AS avg_arpa_usd,
    ROUND((100.0 * monthly_churn_rate)::NUMERIC, 2) AS monthly_churn_rate_pct,
    ROUND((100.0 * cumulative_churn_rate)::NUMERIC, 2) AS cumulative_churn_pct,
    -- SaaS Steady-State LTV = (ARPA * 80% Gross Margin) / Monthly Churn Rate
    ROUND(((avg_arpa_usd * 0.80) / NULLIF(monthly_churn_rate, 0))::NUMERIC, 2) AS estimated_ltv_usd,
    ROUND((((avg_arpa_usd * 0.80) / NULLIF(monthly_churn_rate, 0)) / NULLIF(avg_cac_usd, 0))::NUMERIC, 2) AS ltv_to_cac_ratio,
    ROUND((avg_cac_usd / NULLIF(avg_arpa_usd * 0.80, 0))::NUMERIC, 2) AS cac_payback_months,
    ROUND(total_realized_revenue_usd::NUMERIC, 2) AS total_realized_revenue_usd
FROM channel_rollup
ORDER BY ltv_to_cac_ratio DESC;
