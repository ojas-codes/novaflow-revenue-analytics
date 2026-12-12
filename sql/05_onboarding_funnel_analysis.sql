-- ============================================================================
-- 05_onboarding_funnel_analysis.sql (PostgreSQL)
-- Purpose : 5-Step Product Activation Funnel & Channel Drop-Off Diagnostics
-- Skills  : BOOL_OR Funnel Pivoting, FILTER Clauses, Drop-Off Ratios
-- ============================================================================

WITH funnel_flags AS (
    SELECT
        c.customer_id,
        c.acquisition_channel,
        c.initial_plan,
        BOOL_OR(e.event_name = 'signed_up') AS step_1_signed_up,
        BOOL_OR(e.event_name = 'created_workspace') AS step_2_workspace,
        BOOL_OR(e.event_name = 'connected_integration' AND e.days_since_signup <= 7) AS step_3_integration_7d,
        BOOL_OR(e.event_name = 'invited_teammate' AND e.days_since_signup <= 7) AS step_4_teammate_7d,
        BOOL_OR(e.event_name = 'converted_paid') AS step_5_paid
    FROM dim_customers c
    LEFT JOIN fact_onboarding_events e ON c.customer_id = e.customer_id
    GROUP BY c.customer_id, c.acquisition_channel, c.initial_plan
)
SELECT
    acquisition_channel,
    COUNT(*) AS signups,
    COUNT(*) FILTER (WHERE step_2_workspace) AS created_workspace,
    ROUND((100.0 * COUNT(*) FILTER (WHERE step_2_workspace) / NULLIF(COUNT(*), 0))::NUMERIC, 2) AS pct_workspace,
    COUNT(*) FILTER (WHERE step_3_integration_7d) AS connected_integration_7d,
    ROUND((100.0 * COUNT(*) FILTER (WHERE step_3_integration_7d) / NULLIF(COUNT(*), 0))::NUMERIC, 2) AS pct_integration_7d,
    COUNT(*) FILTER (WHERE step_4_teammate_7d) AS invited_teammate_7d,
    ROUND((100.0 * COUNT(*) FILTER (WHERE step_4_teammate_7d) / NULLIF(COUNT(*), 0))::NUMERIC, 2) AS pct_fully_activated_7d,
    ROUND((
        100.0 * (COUNT(*) FILTER (WHERE step_2_workspace) - COUNT(*) FILTER (WHERE step_3_integration_7d))
        / NULLIF(COUNT(*) FILTER (WHERE step_2_workspace), 0)
    )::NUMERIC, 2) AS integration_step_dropoff_pct
FROM funnel_flags
GROUP BY acquisition_channel
ORDER BY pct_fully_activated_7d DESC;
