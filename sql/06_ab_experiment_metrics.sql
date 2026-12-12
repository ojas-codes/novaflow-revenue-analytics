-- ============================================================================
-- 06_ab_experiment_metrics.sql (PostgreSQL)
-- Purpose : Guided Onboarding A/B Test Readout (Overall & By Plan Tier)
-- Skills  : GROUPING SETS / UNION ALL Readout, FILTER Aggregation
-- ============================================================================

SELECT
    'ALL' AS segment_type,
    'All Plans' AS segment_value,
    variant,
    COUNT(*) AS sample_size,
    COUNT(*) FILTER (WHERE activated_7d) AS activated_users,
    ROUND((100.0 * AVG(CASE WHEN activated_7d THEN 1.0 ELSE 0.0 END))::NUMERIC, 2) AS activation_rate_pct,
    COUNT(*) FILTER (WHERE retained_60d) AS retained_60d_users,
    ROUND((100.0 * AVG(CASE WHEN retained_60d THEN 1.0 ELSE 0.0 END))::NUMERIC, 2) AS retention_60d_pct,
    ROUND(AVG(mrr_60d)::NUMERIC, 2) AS avg_mrr_at_day_60
FROM fact_ab_experiment
GROUP BY variant

UNION ALL

SELECT
    'PLAN_TIER' AS segment_type,
    plan_tier AS segment_value,
    variant,
    COUNT(*) AS sample_size,
    COUNT(*) FILTER (WHERE activated_7d) AS activated_users,
    ROUND((100.0 * AVG(CASE WHEN activated_7d THEN 1.0 ELSE 0.0 END))::NUMERIC, 2) AS activation_rate_pct,
    COUNT(*) FILTER (WHERE retained_60d) AS retained_60d_users,
    ROUND((100.0 * AVG(CASE WHEN retained_60d THEN 1.0 ELSE 0.0 END))::NUMERIC, 2) AS retention_60d_pct,
    ROUND(AVG(mrr_60d)::NUMERIC, 2) AS avg_mrr_at_day_60
FROM fact_ab_experiment
GROUP BY plan_tier, variant
ORDER BY segment_type, segment_value, variant;
