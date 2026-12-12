"""
NovaFlow Revenue & Retention Intelligence
Step 1: Synthetic SaaS Data Generator (Raw Layer)

Generates a realistic 24-month (Jan 2025 - Dec 2026) B2B/Prosumer SaaS dataset
with embedded business dynamics (activation cliff, channel quality mirage,
annual vs monthly retention gap, support friction leading indicator, and an
A/B onboarding experiment) PLUS realistic raw data quality issues for the
ETL cleaning pipeline to detect and remediate.
"""

import csv
import math
import os
import random
from datetime import date, datetime, timedelta

SEED = 42
random.seed(SEED)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(BASE_DIR, "data", "raw")
os.makedirs(RAW_DIR, exist_ok=True)

MONTHS = [
    f"{y}-{m:02d}"
    for y in (2025, 2026)
    for m in range(1, 13)
]  # 24 months: 2025-01 .. 2026-12

PLAN_PRICES = {
    "Starter": 19.0,
    "Pro": 49.0,
    "Business": 129.0,
}

# Realistic channels with distinct CAC, volume, and quality profiles
# Paid Social = high volume, low CAC, poor retention ("vanity metric trap")
# Organic Search & Partner Referral = strong LTV:CAC and expansion
CHANNELS = [
    ("Paid Social", 0.30, 315.0, 42.0),
    ("Paid Search", 0.22, 485.0, 65.0),
    ("Organic Search", 0.24, 235.0, 35.0),
    ("Partner Referral", 0.13, 355.0, 50.0),
    ("Product-Led Viral", 0.11, 165.0, 28.0),
]

REGIONS = [
    ("North America", 0.46),
    ("Europe", 0.29),
    ("APAC", 0.16),
    ("LATAM", 0.09),
]

INDUSTRIES = [
    "SaaS & Tech",
    "E-Commerce",
    "Digital Agency",
    "FinTech",
    "Consulting",
    "Media & Creator",
    "Healthcare Ops",
]

COMPANY_SIZES = [
    ("1-10", 0.42),
    ("11-50", 0.34),
    ("51-200", 0.17),
    ("201+", 0.07),
]

COMPANY_PREFIXES = [
    "Apex", "Bright", "Cloud", "Delta", "Echo", "Flux", "Grid", "Halo", "Ion",
    "Kite", "Lumen", "Metric", "Nexus", "Orbit", "Pulse", "Quanta", "Ripple",
    "Spark", "Strata", "Tempo", "Unity", "Vector", "Wave", "Zenith", "Velo",
    "Craft", "Forge", "Shift", "Scale", "Pivot", "Bloom", "Ridge", "Crest",
]

COMPANY_SUFFIXES = [
    "Labs", "Studio", "Systems", "Digital", "Works", "Media", "HQ", "Group",
    "Solutions", "Analytics", "Commerce", "Ops", "Collective", "Interactive",
    "Ventures", "Technologies", "Partners", "Co",
]


def weighted_choice(items):
    r = random.random()
    cum = 0.0
    for item in items:
        cum += item[1]
        if r <= cum:
            return item[0]
    return items[-1][0]


def month_index_to_date(idx: int, day: int = 1) -> date:
    y = 2025 + idx // 12
    m = (idx % 12) + 1
    return date(y, m, min(day, 28))


def generate_data():
    customers_raw = []
    subs_raw = []
    events_raw = []
    tickets_raw = []
    ab_raw = []

    customer_seq = 1000
    invoice_seq = 50000
    event_seq = 100000
    ticket_seq = 20000
    ab_seq = 8000

    # Monthly signup growth curve across 24 months (total ~2,450 customers)
    monthly_signups = [
        68, 74, 79, 82, 86, 90, 95, 98, 102, 106, 110, 114,
        108, 112, 116, 120, 124, 128, 134, 138, 142, 148, 152, 158,
    ]

    # Track customer objects to coordinate events, tickets, subs, and A/B test
    for m_idx, n_signups in enumerate(monthly_signups):
        signup_month_str = MONTHS[m_idx]
        for _ in range(n_signups):
            customer_seq += 1
            cid = f"CUST-{customer_seq}"
            company = f"{random.choice(COMPANY_PREFIXES)} {random.choice(COMPANY_SUFFIXES)} {customer_seq % 97}"
            s_day = random.randint(1, 28)
            s_date = month_index_to_date(m_idx, s_day)
            s_date_str = s_date.isoformat()

            # Select channel
            ch_r = random.random()
            cum = 0.0
            ch_info = CHANNELS[-1]
            for c in CHANNELS:
                cum += c[1]
                if ch_r <= cum:
                    ch_info = c
                    break
            channel, _, cac_mean, cac_sd = ch_info
            cac_usd = round(max(12.0, random.gauss(cac_mean, cac_sd)), 2)

            region = weighted_choice(REGIONS)
            industry = random.choice(INDUSTRIES)
            comp_size = weighted_choice(COMPANY_SIZES)

            # Plan tier influenced by company size & channel
            if comp_size in ("51-200", "201+"):
                plan = weighted_choice([("Starter", 0.14), ("Pro", 0.44), ("Business", 0.42)])
            elif channel == "Paid Social":
                plan = weighted_choice([("Starter", 0.64), ("Pro", 0.29), ("Business", 0.07)])
            else:
                plan = weighted_choice([("Starter", 0.44), ("Pro", 0.39), ("Business", 0.17)])

            # Billing cycle: Annual more common on Business & Organic/Referral
            annual_prob = 0.14 if plan == "Starter" else (0.26 if plan == "Pro" else 0.42)
            if channel in ("Organic Search", "Partner Referral"):
                annual_prob += 0.07
            if channel == "Paid Social":
                annual_prob -= 0.08
            billing_cycle = "Annual" if random.random() < max(0.05, annual_prob) else "Monthly"

            # A/B Experiment enrollment: Jul 2026 - Oct 2026 (months 18..21) -> ~560+ or Jun-Oct (17..21) -> ~690+
            # Let's run A/B test across Apr 2026 - Oct 2026 (months 15..21) -> ~934 + 300 = ~1,200 users!
            # Actually months 14..21 (Mar 2026 - Oct 2026) = 116+120+124+128+134+138+142+148 = 1,050
            # Plus Feb 2026 (m_idx=13, 112) -> 1,162 users; let's enroll m_idx in 13..21 (Feb-Oct 2026, ~1,162 users)
            # so every enrolled user has >= 60 days (2 full months) observed before Dec 2026!
            in_experiment = 13 <= m_idx <= 21
            ab_variant = None
            if in_experiment:
                ab_variant = "treatment" if random.random() < 0.5 else "control"

            # Onboarding Funnel & 7-Day Activation ("Aha Moment")
            # Base probabilities depend on channel, plan, and A/B treatment
            p_ws = 0.86
            p_int = 0.52
            p_inv = 0.72

            if channel == "Paid Social":
                p_ws -= 0.08
                p_int -= 0.16
                p_inv -= 0.10
            elif channel in ("Organic Search", "Partner Referral", "Product-Led Viral"):
                p_ws += 0.05
                p_int += 0.10
                p_inv += 0.07

            if plan == "Business":
                p_ws += 0.06
                p_int += 0.12
                p_inv += 0.08

            # A/B Test Treatment Effect: Guided Interactive Onboarding Checklist
            # Strong lift on Starter & Pro; modest/minimal lift on Business (white-glove calls already exist)
            if ab_variant == "treatment":
                if plan == "Starter":
                    p_int += 0.17
                    p_inv += 0.09
                elif plan == "Pro":
                    p_int += 0.15
                    p_inv += 0.08
                else:  # Business
                    p_int += 0.03
                    p_inv += 0.02

            p_ws = min(0.98, max(0.30, p_ws))
            p_int = min(0.95, max(0.15, p_int))
            p_inv = min(0.95, max(0.20, p_inv))

            # Record funnel events
            def add_event(ev_name, day_offset):
                nonlocal event_seq
                event_seq += 1
                ev_dt = datetime.combine(s_date + timedelta(days=day_offset), datetime.min.time()) + timedelta(
                    hours=random.randint(1, 22), minutes=random.randint(0, 59)
                )
                events_raw.append({
                    "event_id": f"EVT-{event_seq}",
                    "customer_id": cid,
                    "event_name": ev_name,
                    "event_timestamp": ev_dt.strftime("%Y-%m-%d %H:%M:%S"),
                    "days_since_signup": day_offset,
                })

            add_event("signed_up", 0)
            did_ws = random.random() < p_ws
            did_int = False
            did_inv = False

            if did_ws:
                d_ws = random.choices([0, 1, 2, 3], weights=[0.55, 0.25, 0.12, 0.08])[0]
                add_event("created_workspace", d_ws)
                did_int = random.random() < p_int
                if did_int:
                    d_int = d_ws + random.choices([0, 1, 2, 3, 4], weights=[0.25, 0.30, 0.22, 0.13, 0.10])[0]
                    add_event("connected_integration", d_int)
                    did_inv = random.random() < p_inv
                    if did_inv:
                        d_inv = d_int + random.choices([0, 1, 2, 3], weights=[0.35, 0.30, 0.20, 0.15])[0]
                        add_event("invited_teammate", d_inv)

            # Customer is "Activated in 7d" if connected_integration AND invited_teammate within 7 days
            activated_7d = 1 if (did_int and did_inv) else 0
            add_event("converted_paid", random.choices([0, 1, 2, 3, 5, 7], weights=[0.4, 0.2, 0.15, 0.1, 0.08, 0.07])[0])

            # Write raw customer record (inject ~3% realistic raw dirt)
            dirty_channel = channel
            if random.random() < 0.025:
                dirty_channel = f"  {channel.lower()} "
            elif random.random() < 0.015:
                dirty_channel = channel.upper()

            dirty_region = region
            if random.random() < 0.02:
                dirty_region = random.choice(["", "N/A", "null"])

            cust_row = {
                "customer_id": cid,
                "company_name": company,
                "signup_date": s_date_str,
                "region": dirty_region,
                "industry": industry,
                "company_size": comp_size,
                "acquisition_channel": dirty_channel,
                "initial_plan": plan,
                "billing_cycle": billing_cycle,
                "cac_usd": cac_usd,
            }
            customers_raw.append(cust_row)
            # Inject ~1% duplicate customer signup rows
            if random.random() < 0.01:
                customers_raw.append(dict(cust_row))

            # Simulate monthly subscription lifecycle from signup month to Dec 2026
            current_plan = plan
            current_seats = 1 if plan == "Starter" else (random.randint(3, 6) if plan == "Pro" else random.randint(8, 18))
            base_mrr = PLAN_PRICES[current_plan]
            # Annual gets 15% discount on effective monthly MRR
            current_mrr = round(base_mrr * (0.85 if billing_cycle == "Annual" else 1.0) + max(0, current_seats - 1) * (4.0 if plan == "Pro" else (6.0 if plan == "Business" else 0.0)), 2)

            churned = False
            mrr_at_month_2 = 0.0
            retained_60d = 0

            # Track recent slow/unresolved tickets as a leading churn driver
            recent_bad_tickets = 0
            # Pre-assign underlying engagement health
            base_engagement = random.gauss(0.76 if activated_7d else 0.42, 0.12)
            base_engagement = min(0.98, max(0.10, base_engagement))

            # Pre-simulate churn timing per month so we can reflect realistic 30-day pre-churn usage decay
            monthly_plan_rows = []
            for cur_m in range(m_idx, 24):
                tenure = cur_m - m_idx
                bm_str = MONTHS[cur_m]

                # Generate support tickets for active month
                ticket_prob = 0.15 if current_plan == "Starter" else (0.21 if current_plan == "Pro" else 0.28)
                if not activated_7d and tenure <= 2:
                    ticket_prob += 0.12

                bad_tickets_this_month = 0
                if random.random() < ticket_prob:
                    n_tix = 2 if random.random() < 0.28 else 1
                    for _t in range(n_tix):
                        ticket_seq += 1
                        cat = random.choices(
                            ["Integration Bug", "Billing", "Performance", "How-To", "Feature Request"],
                            weights=[0.28, 0.18, 0.16, 0.26, 0.12],
                        )[0]
                        prio = "High" if cat in ("Integration Bug", "Performance") and random.random() < 0.45 else ("Medium" if random.random() < 0.5 else "Low")
                        is_friction = (cat in ("Integration Bug", "Performance") and random.random() < 0.42) or (random.random() < 0.12)
                        frt = round(random.uniform(26.0, 72.0), 1) if is_friction else round(random.uniform(0.8, 16.0), 1)
                        resolved = 0 if (is_friction and random.random() < 0.35) else 1
                        csat = random.choice([1, 2]) if is_friction else random.choices([3, 4, 5], weights=[0.15, 0.40, 0.45])[0]
                        if frt > 24.0 or resolved == 0:
                            bad_tickets_this_month += 1

                        t_day = random.randint(1, 28)
                        tickets_raw.append({
                            "ticket_id": f"TKT-{ticket_seq}",
                            "customer_id": cid,
                            "created_date": month_index_to_date(cur_m, t_day).isoformat(),
                            "category": cat,
                            "priority": prio,
                            "first_response_hours": frt,
                            "resolved": resolved,
                            "csat_score": csat,
                        })

                prev_month_bad = recent_bad_tickets
                recent_bad_tickets = bad_tickets_this_month

                # Calculate monthly churn probability (tenure >= 1)
                will_churn = False
                if tenure >= 1:
                    # Realistic SaaS hazard: unactivated users churn sharply in early months
                    h = 0.018 if activated_7d else 0.095

                    # Billing cycle effect
                    if billing_cycle == "Annual":
                        if tenure % 12 == 0:
                            h = h * 1.35
                        else:
                            h = h * 0.12

                    # Channel quality effect
                    if channel == "Paid Social":
                        h *= 1.70
                    elif channel == "Paid Search":
                        h *= 1.05
                    elif channel in ("Organic Search", "Partner Referral"):
                        h *= 0.72
                    elif channel == "Product-Led Viral":
                        h *= 0.78

                    # Time-lagged support friction leading indicator (bad tickets in prior/current month)
                    friction_signal = prev_month_bad + bad_tickets_this_month
                    if friction_signal >= 2:
                        h *= 3.2
                    elif friction_signal == 1:
                        h *= 1.65

                    # Early-life tenure risk (months 1-2 sharpest)
                    if tenure <= 2:
                        h *= 1.55
                    elif tenure >= 6:
                        h *= 0.72

                    # A/B experiment direct retention boost beyond activation for Starter/Pro
                    if ab_variant == "treatment" and tenure <= 2 and current_plan != "Business":
                        h *= 0.62

                    h = min(0.55, max(0.002, h))
                    if random.random() < h:
                        will_churn = True

                # Calculate expansion / contraction for surviving customers
                expansion = 0.0
                contraction = 0.0
                if not will_churn and tenure >= 2:
                    exp_prob = 0.068 if activated_7d else 0.015
                    if channel in ("Organic Search", "Partner Referral", "Product-Led Viral"):
                        exp_prob *= 1.35
                    if current_plan == "Business":
                        exp_prob *= 1.25

                    if random.random() < exp_prob:
                        if current_plan == "Starter" and random.random() < 0.48:
                            current_plan = "Pro"
                            new_mrr = round(PLAN_PRICES["Pro"] * (0.85 if billing_cycle == "Annual" else 1.0) + current_seats * 4.0, 2)
                            expansion = round(max(10.0, new_mrr - current_mrr), 2)
                            current_mrr = round(current_mrr + expansion, 2)
                            current_seats += random.randint(1, 3)
                        elif current_plan == "Pro" and random.random() < 0.30:
                            current_plan = "Business"
                            new_mrr = round(PLAN_PRICES["Business"] * (0.85 if billing_cycle == "Annual" else 1.0) + current_seats * 6.0, 2)
                            expansion = round(max(25.0, new_mrr - current_mrr), 2)
                            current_mrr = round(current_mrr + expansion, 2)
                            current_seats += random.randint(2, 5)
                        else:
                            added_seats = random.randint(1, 4)
                            seat_price = 6.0 if current_plan == "Business" else (4.0 if current_plan == "Pro" else 5.0)
                            expansion = round(added_seats * seat_price, 2)
                            current_mrr = round(current_mrr + expansion, 2)
                            current_seats += added_seats
                    elif random.random() < (0.028 if recent_bad_tickets >= 1 else 0.010):
                        if current_mrr > PLAN_PRICES["Starter"] + 12:
                            contraction = round(min(current_mrr * 0.25, random.uniform(8.0, 28.0)), 2)
                            current_mrr = round(current_mrr - contraction, 2)
                            current_seats = max(1, current_seats - 1)

                eng_factor = base_engagement
                if (prev_month_bad + bad_tickets_this_month) >= 1:
                    eng_factor *= 0.74
                if will_churn:
                    eng_factor *= 0.30

                active_days = int(min(30, max(0, round(random.gauss(eng_factor * 24, 2.8)))))
                automations = int(max(0, round(random.gauss(eng_factor * (180 if current_plan == "Business" else (85 if current_plan == "Pro" else 32)), 16))))

                invoice_seq += 1
                inv_id = f"INV-{invoice_seq}"
                status = "churned" if will_churn else "active"
                recorded_mrr = 0.0 if will_churn else current_mrr

                if tenure == 2 and not will_churn:
                    retained_60d = 1
                    mrr_at_month_2 = current_mrr

                bm_out = bm_str.replace("-", "/") if random.random() < 0.02 else bm_str

                sub_row = {
                    "invoice_id": inv_id,
                    "customer_id": cid,
                    "billing_month": bm_out,
                    "plan_tier": current_plan,
                    "billing_cycle": billing_cycle,
                    "mrr_usd": recorded_mrr,
                    "status": status,
                    "expansion_usd": expansion,
                    "contraction_usd": contraction,
                    "seats": current_seats,
                    "active_days_30d": active_days,
                    "automations_run_30d": automations,
                }
                monthly_plan_rows.append(sub_row)

                if will_churn:
                    # Apply realistic 30-day pre-churn usage decay to the month immediately prior to cancellation
                    if len(monthly_plan_rows) >= 2:
                        monthly_plan_rows[-2]["active_days_30d"] = max(1, int(round(monthly_plan_rows[-2]["active_days_30d"] * 0.56)))
                        monthly_plan_rows[-2]["automations_run_30d"] = max(0, int(round(monthly_plan_rows[-2]["automations_run_30d"] * 0.52)))
                    churned = True
                    break

            for sub_row in monthly_plan_rows:
                subs_raw.append(sub_row)
                if random.random() < 0.012:
                    subs_raw.append(dict(sub_row))
                if sub_row["status"] == "active" and random.random() < 0.003:
                    invoice_seq += 1
                    bad_row = dict(sub_row)
                    bad_row["invoice_id"] = f"INV-{invoice_seq}-ERR"
                    bad_row["mrr_usd"] = -abs(sub_row["mrr_usd"])
                    subs_raw.append(bad_row)

            # Record A/B experiment assignment row
            if in_experiment:
                ab_seq += 1
                ab_raw.append({
                    "assignment_id": f"EXP-{ab_seq}",
                    "customer_id": cid,
                    "experiment_name": "guided_onboarding_v2",
                    "variant": ab_variant,
                    "assigned_date": s_date_str,
                    "plan_tier": plan,
                    "acquisition_channel": channel,
                    "activated_7d": activated_7d,
                    "retained_60d": retained_60d,
                    "mrr_60d": round(mrr_at_month_2, 2),
                })

    # Write raw CSVs
    def write_csv(filename, rows):
        path = os.path.join(RAW_DIR, filename)
        with open(path, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            writer.writeheader()
            writer.writerows(rows)
        print(f"Wrote {len(rows):,} rows -> {path}")

    write_csv("raw_customers.csv", customers_raw)
    write_csv("raw_subscriptions_monthly.csv", subs_raw)
    write_csv("raw_onboarding_events.csv", events_raw)
    write_csv("raw_support_tickets.csv", tickets_raw)
    write_csv("raw_ab_experiment.csv", ab_raw)


if __name__ == "__main__":
    generate_data()
