# NovaFlow Revenue & Retention Intelligence

> **End-to-End SaaS Growth, Churn Diagnostics, Unit Economics & A/B Experimentation Analytics Platform**  
> *PostgreSQL 16 Data Warehouse · Production SQL (CTEs, Window Functions, FILTER) · Statistical Hypothesis Testing (Python) · Interactive Executive BI Dashboard*

[![Pipeline](https://img.shields.io/badge/Pipeline-100%25%20Reproducible-10b981)](#quick-start)
[![SQL](https://img.shields.io/badge/SQL-PostgreSQL%2016%20Star%20Schema-336791)](#sql-analytics-suite)
[![Dashboard](https://img.shields.io/badge/Live%20BI-Interactive%20Dashboard-22d3ee)](https://ojas-codes.github.io/novaflow-revenue-analytics/)
[![Impact](https://img.shields.io/badge/Quantified%20Opportunity-%2B%24349.7K%20ARR-f59e0b)](#quantified-growth-roadmap)

> 🔗 **[Open Live Interactive Executive Dashboard →](https://ojas-codes.github.io/novaflow-revenue-analytics/)** *(6 interactive tabs, live slice filters, cohort heatmap, A/B forest plot & PostgreSQL query inspector)*

---

## Executive Summary

**Business Context:** NovaFlow is a B2B/prosumer SaaS workflow platform (`$1.85M ARR`, `1,744 active accounts` as of Dec 2026) growing top-line revenue `+142.9% YoY`, yet experiencing sub-100% Net Revenue Retention (`98.06%` 6-month average) and elevated monthly logo churn (`4.24%`).

This end-to-end analytics project ingests raw billing, onboarding, support, and experimentation logs across **24 months (Jan 2025 – Dec 2026)**, builds an audited **PostgreSQL 16 Star-Schema Data Warehouse**, executes **6 production PostgreSQL analytics scripts** and **statistical hypothesis tests**, and delivers an **interactive 6-tab Executive BI Dashboard** surfacing **+$349,700 in quantified annual ARR upside** (+18.9% on current ARR).

### Headline Metrics (Dec 2026 Snapshot)

| Metric | Value | Benchmark / Context |
| :--- | :---: | :--- |
| **Annualized Recurring Revenue (ARR)** | **$1,848,289** | `+142.9% YoY` (`$154,024 MRR`) |
| **Active Paying Accounts / ARPA** | **1,744 / $88.32** | Starter ($19), Pro ($49), Business ($129) + seats |
| **6-Month Avg NRR / GRR** | **98.06% / 96.61%** | Below 105%+ SaaS expansion target |
| **Blended Unit Economics (LTV : CAC)** | **5.55x** | Blended LTV `$1,776` vs. CAC `$320` |
| **At-Risk High-Value ARR** | **$234,215** | `203` active accounts scoring `< 48/100` health |
| **Quantified Growth Opportunity** | **+$349,700 ARR** | Across 4 data-backed initiatives |

---

## Five Non-Obvious Insights Discovered

1. **The Channel Quality Mirage ("Vanity Metric Trap")**
   - `Paid Social` drives the highest signup volume (`781` customers) at a seemingly attractive CAC (`$315` vs. `$489` for Paid Search).
   - **However**, Paid Social suffers **10.35%/mo churn** and an unprofitable **1.48x LTV:CAC** (below the 3.0x SaaS threshold), whereas `Organic Search` (**11.37x LTV:CAC**, `2.51%/mo` churn) and `Partner Referral` (**8.96x LTV:CAC**, `2.12%/mo` churn) generate 6–7x higher capital efficiency.
2. **The 7-Day "Aha Moment" Activation Cliff**
   - Customers who both **connect an integration** and **invite a teammate within 7 days** churn at **1.11%/mo** (`$6,702` est. LTV) vs. **8.08%/mo** (`$645` est. LTV) for unactivated signups—a **7.3x churn gap**.
   - Funnel analysis pinpoints **Step 3 (Connecting an Integration)** as the steepest drop-off (`2,373 -> 1,373` users).
3. **Survivorship-Bias-Free Support Friction & 30-Day Pre-Churn Usage Decay**
   - Evaluated via a customer-month panel (avoiding lifetime survivorship bias), accounts experiencing **2+ slow (`>24h`) or unresolved tickets in 60 days** churn at **13.33%/mo** vs. **4.32%/mo** baseline (**3.1x risk**).
   - Product usage collapses from **13.6 active days/30d** (healthy accounts) to **6.0 active days** *one full month before cancellation* (-56% decay), creating an actionable **30-day early-warning window** for Customer Success.
4. **Annual Billing Retention Gap**
   - Annual customers churn at **0.91%/mo effective rate** vs. **6.52%/mo** on Monthly billing, yet `$941,191` of Pro/Business ARR remains on Monthly billing.
5. **A/B Experiment Readout with Subgroup Heterogeneity (`guided_onboarding_v2`, n = 1,162)**
   - **Sample Ratio Mismatch (SRM):** **PASSED** (591 Control vs. 571 Treatment, $\chi^2 = 0.344$, $p = 0.5574$).
   - **7-Day Activation Lift:** **+12.89 pp** (`37.9% -> 50.8%`, $Z = 4.42$, $p < 0.0001$).
   - **60-Day Retention Lift:** **+4.98 pp** (`82.1% -> 87.0%`, $Z = 2.34$, $p = 0.0191$).
   - **Subgroup Nuance:** Lift is concentrated in self-serve **Starter (+7.76 pp, $p = 0.030$)** and **Pro (+4.65 pp directional)**, while **Business (+1.10 pp, $p = 0.788$)** shows negligible retention lift because Business customers already receive white-glove onboarding calls. **Recommendation:** Targeted rollout to Starter & Pro immediately.

---

## Quantified Growth Roadmap

| ID | Initiative | Owner | Projected Annual ARR Impact |
| :--- | :--- | :--- | :---: |
| **REC-1** | Ship Guided Onboarding Checklist to 100% of Starter & Pro signups | Product Growth | **+$45,000** |
| **REC-2** | Deploy 30-Day Churn Early-Warning Playbook for 203 At-Risk High-Value Accounts | Customer Success | **+$82,000** |
| **REC-3** | Reallocate 40% of Paid Social budget into Organic SEO & Partner Referrals | Performance Marketing | **+$171,900** |
| **REC-4** | Run Month-3 Annual Billing Upgrade Offer for healthy Monthly Pro/Business accounts | Lifecycle Marketing | **+$50,800** |
| | **Total Quantified ARR Uplift** | | **+$349,700 ARR** |

---

## Architecture & Data Lineage

```mermaid
flowchart LR
    A["Raw CSV Logs<br/>(Messy Webhooks & Events)"] --> B["ETL & Data Quality Audit<br/>src/02_data_cleaning_and_etl.py"]
    B --> C[("PostgreSQL 16 Star Schema DW<br/>novaflow_dw")]
    B --> D["Power BI / Tableau Exports<br/>data/bi_exports/*.csv"]
    C --> E["6 Production SQL Scripts<br/>sql/01..06_*.sql"]
    C --> F["Statistical Engine<br/>src/03_run_analytics_and_stats.py"]
    E --> F
    F --> G["Interactive Executive BI Dashboard<br/>dashboard/index.html"]
```

### Data Quality Anomalies Automatically Remediated
- **27** duplicate customer signup rows removed (`dim_customers`)
- **90** inconsistent acquisition channel strings standardized (`"  paid social "` -> `"Paid Social"`)
- **52** missing/null region values imputed as `"Unknown"`
- **265** duplicate billing webhook invoices deduplicated (`fact_mrr_monthly`)
- **73** corrupted negative-MRR billing error rows quarantined (`Critical`)
- **420** non-ISO month formats normalized (`YYYY/MM` -> `YYYY-MM`)

---

## SQL Analytics Suite

Every query uses idiomatic **PostgreSQL 16** (`FILTER (WHERE ...)`, `AGE()`/`EXTRACT()`, `BOOL_OR()`, `INTERVAL`, `GREATEST`/`LEAST`, `NULLIF`, explicit `::NUMERIC` casting) and exports verified results to `outputs/sql_results/`:

0. `sql/00_schema_postgres.sql` — Normalized Star-Schema DDL (`dim_customers` + 4 fact tables, `CHECK` constraints, `UNIQUE` keys, and B-tree indexes).
1. `sql/01_mrr_waterfall_and_nrr.sql` — MRR Waterfall (New, Expansion, Contraction, Churned MRR), Logo Churn %, GRR %, and NRR % via multi-step CTEs, `LAG()`, and `FILTER`.
2. `sql/02_cohort_retention_matrix.sql` — Monthly signup cohort Logo Retention % and Net Dollar Retention % (Months 0–12) using `AGE()` and `EXTRACT()`.
3. `sql/03_churn_driver_diagnostics.sql` — Acquisition channel unit economics (CAC, ARPA, Monthly Churn, Steady-State LTV, LTV:CAC, Payback Months).
4. `sql/04_rfm_and_customer_health.sql` — Active Customer Health Scoring (0–100) using `NTILE(4)`, `LAG()` MoM usage decay, `INTERVAL '1 month'` ticket windows, and `GREATEST`/`LEAST`.
5. `sql/05_onboarding_funnel_analysis.sql` — 5-step activation funnel using `BOOL_OR()` pivoting and channel drop-off diagnostics.
6. `sql/06_ab_experiment_metrics.sql` — Experiment conversion & retention readout overall and segmented by plan tier.

---

## Interactive Executive Dashboard

Open `dashboard/index.html` directly in any browser (works **100% offline** with zero external dependencies) or deploy the `dashboard/` folder to **GitHub Pages** for a live recruiter URL.

**Dashboard Features:**
- **Global Live Slice Filters** (Acquisition Channel, Plan Tier, Billing Cycle) that dynamically recompute KPIs and MRR trajectories
- **6 Interactive Executive Tabs:** Executive Overview, Cohort Retention Heatmap (Logo % & NDR % toggle), Churn Diagnostics & Searchable At-Risk Account Radar, A/B Experiment Lab with 95% CI Forest Plot, SQL & Data Quality Lineage Explorer, and Prioritized ARR Roadmap
- **Dark / Light Theme Toggle** & interactive hover tooltips across all custom SVG charts

---

## Quick Start

Requires **Python 3.10+** and **PostgreSQL 16** (local PostgreSQL, Docker, Neon, or Supabase):

```bash
# 1. Install PostgreSQL Python driver
pip install -r requirements.txt

# 2. Start local PostgreSQL 16 via Docker (or copy .env.example -> .env and set DATABASE_URL)
docker compose up -d

# 3. Run the entire ETL + PostgreSQL analytics + stats pipeline
python run_all.py
```

Then open `dashboard/index.html` in your browser, or load `data/bi_exports/*.csv` directly into **Power BI** or **Tableau Public**.

---

## Repository Structure

```text
novaflow-revenue-analytics/
├── run_all.py                        # One-command full pipeline runner
├── docker-compose.yml                # One-command PostgreSQL 16 warehouse setup
├── requirements.txt                  # Python PostgreSQL driver (psycopg)
├── .env.example                      # DATABASE_URL template (local / Neon / Supabase)
├── README.md                         # Recruiter-ready portfolio overview
├── src/
│   ├── db_postgres.py                # PostgreSQL connection & Decimal/Date serializer
│   ├── 01_generate_raw_data.py       # 24-month realistic SaaS data + raw anomaly generator
│   ├── 02_data_cleaning_and_etl.py   # Data quality audit, cleaning, PostgreSQL DW & BI exports
│   └── 03_run_analytics_and_stats.py # PostgreSQL runner, Z-test/Chi2/Welch-t engine, ARR modeler
├── sql/
│   ├── 00_schema_postgres.sql        # Normalized Star-Schema DDL + constraints + indexes
│   ├── 01_mrr_waterfall_and_nrr.sql
│   ├── 02_cohort_retention_matrix.sql
│   ├── 03_churn_driver_diagnostics.sql
│   ├── 04_rfm_and_customer_health.sql
│   ├── 05_onboarding_funnel_analysis.sql
│   └── 06_ab_experiment_metrics.sql
├── dashboard/
│   ├── index.html                    # Standalone interactive executive BI dashboard
│   ├── styles.css
│   ├── app.js
│   └── dashboard_data.js             # Auto-generated verified dataset
├── data/
│   ├── raw/                          # Raw uncleaned source CSVs
│   └── bi_exports/                   # Power BI / Tableau-ready star-schema CSVs
├── outputs/
│   ├── analytics_summary.json
│   ├── data_quality_report.json
│   └── sql_results/                  # CSV outputs of all 6 SQL queries
└── docs/
    ├── executive_memo.md             # 1-page VP of Growth business recommendation memo
    └── interview_and_resume_guide.md # Resume bullets, LinkedIn post & interview Q&A prep
```
