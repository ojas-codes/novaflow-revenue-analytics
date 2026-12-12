-- ============================================================================
-- 04_rfm_and_customer_health.sql (PostgreSQL)
-- Purpose : Active Customer Health Score, RFM Segmentation & At-Risk ARR Radar
-- Skills  : NTILE(), LAG() Usage Decay, INTERVAL Date Windows, GREATEST/LEAST
-- ============================================================================

WITH latest_month AS (
    SELECT MAX(billing_month) AS max_month FROM fact_mrr_monthly
),
usage_trend AS (
    SELECT
        m.customer_id,
        m.billing_month,
        m.plan_tier,
        m.billing_cycle,
        m.mrr_usd,
        m.seats,
        m.active_days_30d,
        m.automations_run_30d,
        LAG(m.active_days_30d, 1) OVER (
            PARTITION BY m.customer_id ORDER BY m.billing_month
        ) AS prev_active_days,
        ROW_NUMBER() OVER (
            PARTITION BY m.customer_id ORDER BY m.billing_month
        ) AS tenure_months
    FROM fact_mrr_monthly m
    WHERE m.status = 'active'
),
recent_tickets AS (
    SELECT
        t.customer_id,
        COUNT(*) AS tickets_60d,
        COUNT(*) FILTER (WHERE t.first_response_hours > 24.0 OR NOT t.resolved) AS bad_tickets_60d,
        ROUND(AVG(t.csat_score)::NUMERIC, 2) AS avg_csat_60d
    FROM fact_support_tickets t
    CROSS JOIN latest_month lm
    WHERE t.created_month >= (lm.max_month - INTERVAL '1 month')
    GROUP BY t.customer_id
),
active_snapshot AS (
    SELECT
        u.customer_id,
        c.company_name,
        c.acquisition_channel,
        c.region,
        c.activated_7d,
        u.plan_tier,
        u.billing_cycle,
        u.mrr_usd,
        ROUND((u.mrr_usd * 12.0)::NUMERIC, 2) AS arr_usd,
        u.seats,
        u.tenure_months,
        u.active_days_30d,
        COALESCE(u.prev_active_days, u.active_days_30d) AS prev_active_days,
        u.automations_run_30d,
        COALESCE(t.tickets_60d, 0) AS tickets_60d,
        COALESCE(t.bad_tickets_60d, 0) AS bad_tickets_60d,
        COALESCE(t.avg_csat_60d, 5.00) AS avg_csat_60d
    FROM usage_trend u
    JOIN latest_month lm ON u.billing_month = lm.max_month
    JOIN dim_customers c ON u.customer_id = c.customer_id
    LEFT JOIN recent_tickets t ON u.customer_id = t.customer_id
),
scored AS (
    SELECT
        *,
        NTILE(4) OVER (ORDER BY active_days_30d ASC) AS engagement_quartile,
        NTILE(4) OVER (ORDER BY automations_run_30d ASC) AS usage_quartile,
        NTILE(4) OVER (ORDER BY mrr_usd ASC) AS value_quartile,
        ROUND(
            COALESCE(100.0 * (active_days_30d - prev_active_days) / NULLIF(prev_active_days, 0), 0.0)::NUMERIC,
            1
        ) AS usage_mom_delta_pct
    FROM active_snapshot
),
health_calc AS (
    SELECT
        *,
        GREATEST(0, LEAST(100,
            (
                25
                + (engagement_quartile * 10)
                + (usage_quartile * 8)
                + (CASE WHEN activated_7d THEN 10 ELSE 0 END)
                + (CASE WHEN billing_cycle = 'Annual' THEN 8 ELSE 0 END)
                - (bad_tickets_60d * 18)
                - (CASE WHEN usage_mom_delta_pct <= -30.0 THEN 16 ELSE 0 END)
                - (CASE WHEN active_days_30d <= 7 THEN 14 ELSE 0 END)
            )::INT
        )) AS health_score
    FROM scored
)
SELECT
    customer_id,
    company_name,
    plan_tier,
    billing_cycle,
    acquisition_channel,
    mrr_usd,
    arr_usd,
    tenure_months,
    active_days_30d,
    usage_mom_delta_pct,
    bad_tickets_60d,
    health_score,
    CASE
        WHEN health_score >= 78 AND value_quartile >= 3 THEN 'Champions'
        WHEN health_score >= 65 THEN 'Healthy Loyal'
        WHEN health_score < 48 AND mrr_usd >= 49.0 THEN 'At-Risk High Value'
        WHEN health_score < 48 THEN 'At-Risk Low Value'
        ELSE 'Needs Attention'
    END AS customer_segment
FROM health_calc
ORDER BY
    CASE WHEN health_score < 48 AND mrr_usd >= 49.0 THEN 0 ELSE 1 END,
    arr_usd DESC,
    health_score ASC;
