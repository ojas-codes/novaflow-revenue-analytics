"""
NovaFlow Revenue & Retention Intelligence
Step 2: Data Quality Audit, Cleaning & PostgreSQL Data Warehouse ETL

Reads raw messy CSVs from data/raw/, audits & fixes data quality issues:
  - Deduplicates customer records and duplicate billing webhook invoices
  - Standardizes inconsistent channel casing & whitespace
  - Imputes missing/null regions as 'Unknown'
  - Filters corrupted negative-MRR billing error rows
  - Normalizes date/month strings (YYYY/MM -> YYYY-MM-01 DATE)
Loads clean normalized tables into PostgreSQL using sql/00_schema_postgres.sql,
exports Power BI / Tableau-ready star-schema CSVs (data/bi_exports/), and
writes a transparent Data Quality Audit Report (outputs/data_quality_report.json).
"""

import csv
import json
import os
from datetime import datetime

from db_postgres import get_database_url, get_pg_connection

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(BASE_DIR, "data", "raw")
BI_DIR = os.path.join(BASE_DIR, "data", "bi_exports")
OUT_DIR = os.path.join(BASE_DIR, "outputs")
SCHEMA_SQL_PATH = os.path.join(BASE_DIR, "sql", "00_schema_postgres.sql")

os.makedirs(BI_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

CANONICAL_CHANNELS = {
    "paid social": "Paid Social",
    "paid search": "Paid Search",
    "organic search": "Organic Search",
    "partner referral": "Partner Referral",
    "product-led viral": "Product-Led Viral",
}


def read_csv(name):
    path = os.path.join(RAW_DIR, name)
    with open(path, "r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_csv(path, fieldnames, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)


def run_etl():
    audit = {
        "run_timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "warehouse": "PostgreSQL",
        "tables": {},
        "issues_remediated": [],
    }

    # 1. Clean Customers
    raw_cust = read_csv("raw_customers.csv")
    seen_cids = set()
    clean_cust = []
    dup_cust = 0
    norm_channels = 0
    imputed_regions = 0

    for r in raw_cust:
        cid = r["customer_id"].strip()
        if cid in seen_cids:
            dup_cust += 1
            continue
        seen_cids.add(cid)

        raw_ch = r["acquisition_channel"]
        canon_ch = CANONICAL_CHANNELS.get(raw_ch.strip().lower(), raw_ch.strip())
        if canon_ch != raw_ch:
            norm_channels += 1

        raw_reg = r["region"].strip()
        if raw_reg in ("", "N/A", "null", "None"):
            region = "Unknown"
            imputed_regions += 1
        else:
            region = raw_reg

        s_date = r["signup_date"].strip()
        clean_cust.append({
            "customer_id": cid,
            "company_name": r["company_name"].strip(),
            "signup_date": s_date,
            "signup_month": f"{s_date[:7]}-01",
            "region": region,
            "industry": r["industry"].strip(),
            "company_size": r["company_size"].strip(),
            "acquisition_channel": canon_ch,
            "initial_plan": r["initial_plan"].strip(),
            "billing_cycle": r["billing_cycle"].strip(),
            "cac_usd": round(float(r["cac_usd"]), 2),
        })

    audit["tables"]["dim_customers"] = {
        "raw_rows": len(raw_cust),
        "clean_rows": len(clean_cust),
        "dropped_rows": dup_cust,
    }
    audit["issues_remediated"].extend([
        {"table": "dim_customers", "issue": "Duplicate signup rows removed", "count": dup_cust, "severity": "High"},
        {"table": "dim_customers", "issue": "Acquisition channel casing/whitespace standardized", "count": norm_channels, "severity": "Medium"},
        {"table": "dim_customers", "issue": "Missing/N/A regions imputed as 'Unknown'", "count": imputed_regions, "severity": "Low"},
    ])

    # 2. Clean Subscriptions Monthly
    raw_subs = read_csv("raw_subscriptions_monthly.csv")
    seen_inv = set()
    seen_cust_month = set()
    clean_subs = []
    dup_inv = 0
    neg_mrr_err = 0
    date_fmt_fixed = 0

    for r in raw_subs:
        inv = r["invoice_id"].strip()
        if inv in seen_inv:
            dup_inv += 1
            continue
        seen_inv.add(inv)

        mrr = float(r["mrr_usd"])
        if mrr < 0 or inv.endswith("-ERR"):
            neg_mrr_err += 1
            continue

        bm_raw = r["billing_month"].strip()
        bm_ym = bm_raw.replace("/", "-")
        if bm_ym != bm_raw:
            date_fmt_fixed += 1

        cid = r["customer_id"].strip()
        if (cid, bm_ym) in seen_cust_month:
            dup_inv += 1
            continue
        seen_cust_month.add((cid, bm_ym))

        clean_subs.append({
            "invoice_id": inv,
            "customer_id": cid,
            "billing_month": f"{bm_ym}-01",
            "plan_tier": r["plan_tier"].strip(),
            "billing_cycle": r["billing_cycle"].strip(),
            "mrr_usd": round(mrr, 2),
            "status": r["status"].strip().lower(),
            "expansion_usd": round(float(r["expansion_usd"]), 2),
            "contraction_usd": round(float(r["contraction_usd"]), 2),
            "seats": int(r["seats"]),
            "active_days_30d": int(r["active_days_30d"]),
            "automations_run_30d": int(r["automations_run_30d"]),
        })

    audit["tables"]["fact_mrr_monthly"] = {
        "raw_rows": len(raw_subs),
        "clean_rows": len(clean_subs),
        "dropped_rows": dup_inv + neg_mrr_err,
    }
    audit["issues_remediated"].extend([
        {"table": "fact_mrr_monthly", "issue": "Duplicate webhook invoices deduplicated", "count": dup_inv, "severity": "High"},
        {"table": "fact_mrr_monthly", "issue": "Corrupted negative-MRR billing error rows quarantined", "count": neg_mrr_err, "severity": "Critical"},
        {"table": "fact_mrr_monthly", "issue": "Non-ISO billing_month strings normalized (YYYY/MM -> DATE)", "count": date_fmt_fixed, "severity": "Medium"},
    ])

    # 3. Clean Onboarding Events
    raw_ev = read_csv("raw_onboarding_events.csv")
    clean_ev = []
    seen_ev = set()
    for r in raw_ev:
        eid = r["event_id"].strip()
        if eid in seen_ev:
            continue
        seen_ev.add(eid)
        clean_ev.append({
            "event_id": eid,
            "customer_id": r["customer_id"].strip(),
            "event_name": r["event_name"].strip(),
            "event_timestamp": r["event_timestamp"].strip(),
            "days_since_signup": int(r["days_since_signup"]),
        })
    audit["tables"]["fact_onboarding_events"] = {
        "raw_rows": len(raw_ev),
        "clean_rows": len(clean_ev),
        "dropped_rows": len(raw_ev) - len(clean_ev),
    }

    int_cids = {e["customer_id"] for e in clean_ev if e["event_name"] == "connected_integration" and e["days_since_signup"] <= 7}
    inv_cids = {e["customer_id"] for e in clean_ev if e["event_name"] == "invited_teammate" and e["days_since_signup"] <= 7}
    activated_cids = int_cids & inv_cids
    for c in clean_cust:
        c["activated_7d"] = c["customer_id"] in activated_cids

    # 4. Clean Support Tickets
    raw_tix = read_csv("raw_support_tickets.csv")
    clean_tix = []
    seen_tix = set()
    for r in raw_tix:
        tid = r["ticket_id"].strip()
        if tid in seen_tix:
            continue
        seen_tix.add(tid)
        c_date = r["created_date"].strip()
        clean_tix.append({
            "ticket_id": tid,
            "customer_id": r["customer_id"].strip(),
            "created_date": c_date,
            "created_month": f"{c_date[:7]}-01",
            "category": r["category"].strip(),
            "priority": r["priority"].strip(),
            "first_response_hours": round(float(r["first_response_hours"]), 1),
            "resolved": bool(int(r["resolved"])),
            "csat_score": int(r["csat_score"]),
        })
    audit["tables"]["fact_support_tickets"] = {
        "raw_rows": len(raw_tix),
        "clean_rows": len(clean_tix),
        "dropped_rows": len(raw_tix) - len(clean_tix),
    }

    # 5. Clean A/B Experiment
    raw_ab = read_csv("raw_ab_experiment.csv")
    clean_ab = []
    seen_ab = set()
    for r in raw_ab:
        aid = r["assignment_id"].strip()
        if aid in seen_ab:
            continue
        seen_ab.add(aid)
        clean_ab.append({
            "assignment_id": aid,
            "customer_id": r["customer_id"].strip(),
            "experiment_name": r["experiment_name"].strip(),
            "variant": r["variant"].strip().lower(),
            "assigned_date": r["assigned_date"].strip(),
            "plan_tier": r["plan_tier"].strip(),
            "acquisition_channel": r["acquisition_channel"].strip(),
            "activated_7d": bool(int(r["activated_7d"])),
            "retained_60d": bool(int(r["retained_60d"])),
            "mrr_60d": round(float(r["mrr_60d"]), 2),
        })
    audit["tables"]["fact_ab_experiment"] = {
        "raw_rows": len(raw_ab),
        "clean_rows": len(clean_ab),
        "dropped_rows": len(raw_ab) - len(clean_ab),
    }

    # Export Power BI / Tableau-ready Star Schema CSVs
    write_csv(os.path.join(BI_DIR, "dim_customers.csv"), list(clean_cust[0].keys()), clean_cust)
    write_csv(os.path.join(BI_DIR, "fact_mrr_monthly.csv"), list(clean_subs[0].keys()), clean_subs)
    write_csv(os.path.join(BI_DIR, "fact_onboarding_events.csv"), list(clean_ev[0].keys()), clean_ev)
    write_csv(os.path.join(BI_DIR, "fact_support_tickets.csv"), list(clean_tix[0].keys()), clean_tix)
    write_csv(os.path.join(BI_DIR, "fact_ab_experiment.csv"), list(clean_ab[0].keys()), clean_ab)

    # Save Data Quality Report
    dq_json = os.path.join(OUT_DIR, "data_quality_report.json")
    with open(dq_json, "w", encoding="utf-8") as f:
        json.dump(audit, f, indent=2)

    # Load into PostgreSQL Data Warehouse
    conn, driver = get_pg_connection()
    with open(SCHEMA_SQL_PATH, "r", encoding="utf-8") as f:
        schema_sql = f.read()

    with conn.cursor() as cur:
        cur.execute(schema_sql)

        cur.executemany(
            """
            INSERT INTO dim_customers (
                customer_id, company_name, signup_date, signup_month, region,
                industry, company_size, acquisition_channel, initial_plan,
                billing_cycle, cac_usd, activated_7d
            ) VALUES (
                %(customer_id)s, %(company_name)s, %(signup_date)s, %(signup_month)s, %(region)s,
                %(industry)s, %(company_size)s, %(acquisition_channel)s, %(initial_plan)s,
                %(billing_cycle)s, %(cac_usd)s, %(activated_7d)s
            )
            """,
            clean_cust,
        )

        cur.executemany(
            """
            INSERT INTO fact_mrr_monthly (
                invoice_id, customer_id, billing_month, plan_tier, billing_cycle,
                mrr_usd, status, expansion_usd, contraction_usd, seats,
                active_days_30d, automations_run_30d
            ) VALUES (
                %(invoice_id)s, %(customer_id)s, %(billing_month)s, %(plan_tier)s, %(billing_cycle)s,
                %(mrr_usd)s, %(status)s, %(expansion_usd)s, %(contraction_usd)s, %(seats)s,
                %(active_days_30d)s, %(automations_run_30d)s
            )
            """,
            clean_subs,
        )

        cur.executemany(
            """
            INSERT INTO fact_onboarding_events (
                event_id, customer_id, event_name, event_timestamp, days_since_signup
            ) VALUES (
                %(event_id)s, %(customer_id)s, %(event_name)s, %(event_timestamp)s, %(days_since_signup)s
            )
            """,
            clean_ev,
        )

        cur.executemany(
            """
            INSERT INTO fact_support_tickets (
                ticket_id, customer_id, created_date, created_month, category,
                priority, first_response_hours, resolved, csat_score
            ) VALUES (
                %(ticket_id)s, %(customer_id)s, %(created_date)s, %(created_month)s, %(category)s,
                %(priority)s, %(first_response_hours)s, %(resolved)s, %(csat_score)s
            )
            """,
            clean_tix,
        )

        cur.executemany(
            """
            INSERT INTO fact_ab_experiment (
                assignment_id, customer_id, experiment_name, variant, assigned_date,
                plan_tier, acquisition_channel, activated_7d, retained_60d, mrr_60d
            ) VALUES (
                %(assignment_id)s, %(customer_id)s, %(experiment_name)s, %(variant)s, %(assigned_date)s,
                %(plan_tier)s, %(acquisition_channel)s, %(activated_7d)s, %(retained_60d)s, %(mrr_60d)s
            )
            """,
            clean_ab,
        )

    conn.commit()
    conn.close()

    print(f"PostgreSQL Data Warehouse loaded via {driver} -> {get_database_url()}")
    print(f"BI Star-Schema exports written -> {BI_DIR}")
    print(f"Data Quality Audit saved -> {dq_json}")
    for tbl, stats in audit["tables"].items():
        print(f"  {tbl:24s}: raw={stats['raw_rows']:,} -> clean={stats['clean_rows']:,} (dropped={stats['dropped_rows']:,})")


if __name__ == "__main__":
    run_etl()
