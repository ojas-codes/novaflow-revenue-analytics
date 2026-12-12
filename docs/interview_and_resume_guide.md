# Recruiter, Resume & Interview Mastery Guide

Use this playbook to turn **NovaFlow Revenue & Retention Intelligence** into interviews and an internship offer fast.

---

## 1. Copy-Paste ATS Resume Bullet Points

Pick 3–4 bullets tailored to the job description:

**NovaFlow SaaS Revenue & Retention Intelligence** | *PostgreSQL, Python, Statistical A/B Testing, Interactive BI Dashboard*
- Engineered an end-to-end analytics pipeline in **Python & PostgreSQL 16** processing **41,000+ raw SaaS records** across a normalized 5-table star schema; built automated data quality checks that deduplicated 292 billing/signup records and quarantined 73 negative-MRR anomalies.
- Authored **6 production PostgreSQL scripts** (multi-step CTEs, `LAG()`, `NTILE()`, `FILTER`, `AGE()` cohort indexing) to compute MRR Waterfalls, Net Revenue Retention (`98.1%`), 12-month retention matrices, and a 0–100 Customer Health Score flagging **$234K ARR across 203 at-risk accounts**.
- Uncovered a marketing **vanity-metric trap** showing Paid Social had low CAC (`$315`) but unprofitable **1.48x LTV:CAC** (`10.4%/mo` churn) vs. Organic Search (**11.4x LTV:CAC**); quantified **+$349.7K ARR** in retention and budget-reallocation recommendations.
- Evaluated a **1,162-user onboarding A/B test** using Chi-Square **Sample Ratio Mismatch (SRM)** checks ($p = 0.557$) and two-proportion Z-tests, proving **+12.9 pp** activation lift ($p < 0.0001$) and **+5.0 pp** 60-day retention lift ($p = 0.019$) concentrated in self-serve tiers.
- Built an interactive **6-tab Executive BI Dashboard** (live slice filters, cohort heatmap, 95% CI forest plot, SQL lineage explorer) plus star-schema CSV exports for Power BI / Tableau.

---

## 2. 60-Second Recruiter / Hiring Manager Pitch

> *"I wanted a portfolio project that goes beyond plotting a clean Kaggle CSV, so I built an end-to-end SaaS Revenue & Retention Intelligence platform for a simulated $1.85M ARR subscription company. First, I built a Python ETL pipeline that audits messy webhook billing data and loads a normalized 5-table PostgreSQL star schema. Next, I wrote production PostgreSQL queries using CTEs, `FILTER`, and window functions like `LAG` and `NTILE` to build an MRR waterfall, cohort retention matrix, and a customer health score. Three findings stood out: Paid Social looked cheap on CAC but was actually unprofitable at 1.48x LTV:CAC; usage drops 56% a full month before cancellation, giving CS a 30-day save window; and an onboarding A/B test passed SRM and lifted 60-day retention by 5 percentage points—specifically in Starter and Pro tiers, not Business. In total, I quantified $350K in annual ARR upside and delivered an interactive executive dashboard and 1-page VP memo."*

---

## 3. LinkedIn Post Template (High Engagement)

> Most data analyst portfolios stop at charts. Hiring managers want **business decisions**.
>
> I just built an end-to-end SaaS Revenue & Retention Analytics platform (**NovaFlow Intelligence**) using SQL, Python, Statistical Experimentation, and an Interactive Executive BI Dashboard.
>
> Here are 3 real-world analytical traps I built into & solved in this project:
> 1. **The Vanity Metric Trap:** Paid Social had a lower CAC ($315) than Paid Search ($489)—but 10.4%/mo churn made it unprofitable (1.48x LTV:CAC) vs. Organic Search (11.4x LTV:CAC).
> 2. **Survivorship Bias in Support Data:** Naive lifetime ticket counts make high-ticket accounts look *more* loyal (because they lived longer!). Switching to a trailing 60-day customer-month SQL panel revealed that 2+ slow/unresolved tickets actually **triple** monthly churn (4.3% → 13.3%).
> 3. **A/B Test Subgroup Heterogeneity:** After verifying no Sample Ratio Mismatch (SRM p = 0.56), our onboarding test showed +5.0pp 60-day retention lift overall—but slicing by plan tier showed the gain came from Starter/Pro self-serve, not Business!
>
> Total quantified impact: **+$349.7K ARR** across 4 prioritized recommendations.
>
> Live interactive dashboard: https://ojas-codes.github.io/novaflow-revenue-analytics/
> Full PostgreSQL code + Executive Memo on GitHub: https://github.com/ojas-codes/novaflow-revenue-analytics
>
> Actively seeking **Data Analyst / Product Analytics / BI Internships** — would love to connect! #DataAnalytics #SQL #Python #ABTesting #SaaS

---

## 4. Top 10 Interview Questions & Model Answers

### Q1: Explain how you calculated the MRR Waterfall in SQL.
**Model Answer:** In `01_mrr_waterfall_and_nrr.sql`, I used a multi-step CTE. First, `LAG(mrr_usd, 1, 0) OVER (PARTITION BY customer_id ORDER BY billing_month)` retrieves each customer's prior-month MRR so that when a customer's status switches to `'churned'`, we accurately capture their **Churned MRR** (which is now $0 in the current row!). Then I aggregated New, Expansion, Contraction, and Churned MRR by month and used a second `LAG(ending_mrr)` across months to compute Starting MRR, GRR `(Starting - Contraction - Churn) / Starting`, and NRR `(Starting + Expansion - Contraction - Churn) / Starting`.

### Q2: What is the difference between GRR and NRR, and why does it matter?
**Model Answer:** **Gross Revenue Retention (GRR)** ignores expansion upgrades and is capped at 100%—it measures how well you keep existing revenue (`96.61%` monthly avg here). **Net Revenue Retention (NRR)** includes expansion MRR from seat additions and plan upgrades (`98.06%`). World-class SaaS targets `>105%` NRR so existing cohorts grow even with zero new sales.

### Q3: How did you avoid survivorship bias when analyzing support tickets and churn?
**Model Answer:** A classic mistake is grouping by `customer_id`, summing total lifetime tickets, and comparing churn rates. That creates survivorship bias because long-lived customers naturally accumulate more tickets, making tickets look *negatively* correlated with churn! Instead, I built a **customer-month panel** joining each customer's billing month with friction tickets in the **trailing 60 days** (`billing_month` and `billing_month - 1`). That cleanly exposed the true causal signal: 2+ recent friction tickets triple monthly churn (`4.32% -> 13.33%`).

### Q4: Why did you run an SRM check on the A/B test before looking at p-values?
**Model Answer:** **Sample Ratio Mismatch (SRM)** checks whether the observed control/treatment split (`591` vs. `571`) matches the expected 50/50 randomization using a Chi-Square Goodness-of-Fit test (`p = 0.5574`, PASSED). If SRM fails (`p < 0.01`), it signals a logging bug, bot traffic, or broken assignment—meaning any lift or p-value from the experiment is untrustworthy and must be invalidated before making business decisions.

### Q5: Why use a Two-Proportion Z-test for activation/retention and Welch's t-test for MRR?
**Model Answer:** Activation and 60-day retention are **binary Bernoulli proportions** (`0` or `1`), so a two-proportion Z-test is appropriate for testing difference in conversion rates. Day-60 MRR is a **continuous, skewed variable** where variances between groups may differ, so Welch's t-test (which does not assume equal variance) is more robust than a standard Student's t-test.

### Q6: Why didn't you recommend rolling out the A/B test to Business tier?
**Model Answer:** Even though overall 60-day retention lifted `+4.98 pp` ($p = 0.019$), slicing by tier showed Starter lifted `+7.76 pp` ($p = 0.030$) and Pro lifted `+4.65 pp`, while Business lifted only `+1.10 pp` ($p = 0.788$, wide CI `[-6.87, +9.07]`). Business customers already receive white-glove onboarding calls, so forcing an automated checklist adds UI friction with no proven retention upside.

### Q7: Explain your LTV formula and its limitations.
**Model Answer:** I used the standard SaaS steady-state formula: `LTV = (ARPA × Gross Margin) / Monthly Churn Rate`, assuming 80% SaaS gross margin. Its limitation is that it assumes constant monthly churn over time (exponential decay), whereas real SaaS churn typically declines with tenure (early months churn higher than Month 12+). In production with 3+ years of history, I would validate it against empirical discounted cohort LTV curves.

### Q8: How did you design the Customer Health Score?
**Model Answer:** In `04_rfm_and_customer_health.sql`, I used `NTILE(4)` quartiles on 30-day active days and automations run, rewarded 7-day activation and Annual contracts, and applied heavy penalties for recent slow/unresolved support tickets (`-18` each), `>=30%` MoM usage drops (`-16`), and low activity (`<=7` days, `-14`), clamped to `0–100`. Intersecting low health (`<48`) with high value (`MRR >= $49`) gives Customer Success a prioritized save list of 203 accounts worth `$234K ARR`.

### Q9: What real-world data quality issues did your ETL catch?
**Model Answer:** Duplicate billing webhook events (`265` rows — which would falsely inflate MRR!), corrupted negative-MRR rows (`73` rows), duplicate signup rows (`27`), messy channel casing/whitespace (`90` rows — which would split `"Paid Social"` into multiple bars on a chart!), missing regions (`52`), and inconsistent `YYYY/MM` date formats (`420`).

### Q10: How would you deploy this for a live company?
**Model Answer:** Point `DATABASE_URL` to a managed PostgreSQL / Snowflake / BigQuery cloud warehouse, orchestrate the SQL transformations in **dbt** (with automated `not_null`, `unique`, and `accepted_values` tests matching my ETL audit), schedule daily runs via Airflow, push the At-Risk table to Salesforce/Slack via Reverse ETL (Hightouch/Census), and connect Looker/Power BI/Tableau to the star-schema mart.
