-- ============================================================================
-- 02_cohort_retention_matrix.sql (PostgreSQL)
-- Purpose : Monthly Signup Cohort Retention (Logo % & Net Dollar Retention %)
-- Skills  : AGE() & EXTRACT() Date Math, Cohort Baseline Joins, Aggregation
-- ============================================================================

WITH cohort_activity AS (
    SELECT
        c.signup_month AS cohort_month,
        m.customer_id,
        (
            EXTRACT(YEAR FROM AGE(m.billing_month, c.signup_month))::INT * 12
            + EXTRACT(MONTH FROM AGE(m.billing_month, c.signup_month))::INT
        ) AS months_since_signup,
        m.mrr_usd
    FROM fact_mrr_monthly m
    JOIN dim_customers c ON m.customer_id = c.customer_id
    WHERE m.status = 'active'
),
cohort_sizes AS (
    SELECT
        cohort_month,
        COUNT(DISTINCT customer_id) AS cohort_customers,
        ROUND(SUM(mrr_usd)::NUMERIC, 2) AS cohort_m0_mrr
    FROM cohort_activity
    WHERE months_since_signup = 0
    GROUP BY cohort_month
),
cohort_retention AS (
    SELECT
        a.cohort_month,
        a.months_since_signup,
        s.cohort_customers,
        s.cohort_m0_mrr,
        COUNT(DISTINCT a.customer_id) AS retained_customers,
        ROUND(SUM(a.mrr_usd)::NUMERIC, 2) AS retained_mrr
    FROM cohort_activity a
    JOIN cohort_sizes s ON a.cohort_month = s.cohort_month
    WHERE a.months_since_signup BETWEEN 0 AND 12
    GROUP BY a.cohort_month, a.months_since_signup, s.cohort_customers, s.cohort_m0_mrr
)
SELECT
    TO_CHAR(cohort_month, 'YYYY-MM') AS cohort_month,
    months_since_signup,
    cohort_customers,
    retained_customers,
    ROUND((100.0 * retained_customers / NULLIF(cohort_customers, 0))::NUMERIC, 2) AS logo_retention_pct,
    cohort_m0_mrr,
    retained_mrr,
    ROUND((100.0 * retained_mrr / NULLIF(cohort_m0_mrr, 0))::NUMERIC, 2) AS net_dollar_retention_pct
FROM cohort_retention
ORDER BY cohort_month, months_since_signup;
