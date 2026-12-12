# Executive Memorandum — FY27 Revenue Retention & Growth Strategy

**To:** VP of Growth & Executive Leadership Team  
**From:** Growth & Revenue Analytics  
**Date:** December 2026  
**Subject:** Closing NovaFlow's Retention Leak — Quantified Roadmap to Unlock **+$349.7K ARR**

---

## 1. Situation & Problem Statement
NovaFlow scaled to **$1.85M ARR** (`$154.0K MRR`, `1,744` active accounts, `+142.9% YoY`) in 2026. However, underlying retention efficiency is eroding capital returns:
- **6-Month Average NRR is 98.06%** (below the 105%+ benchmark for healthy SaaS compounding) and **monthly logo churn averages 4.24%**.
- **203 active Pro/Business accounts ($234.2K ARR)** currently exhibit critical churn risk (`Health Score < 48/100`).

We audited 24 months of billing, product onboarding, support SLA, and A/B experiment telemetry (`2,684` acquired customers; `21,511` cleaned monthly snapshots) to diagnose root causes and size corrective levers.

---

## 2. Core Diagnostic Findings

### A. Acquisition Spend Is Misallocated Toward a Low-LTV Vanity Channel
- `Paid Social` appears efficient on top-of-funnel CAC (`$315` vs. `$489` Paid Search) and supplies `29%` of total signups.
- Yet Paid Social suffers **10.35%/mo churn** and an unprofitable **1.48x LTV:CAC** (below the 3.0x floor). By contrast, `Organic Search` (**11.37x LTV:CAC**, `2.51%/mo` churn) and `Partner Referral` (**8.96x LTV:CAC**, `2.12%/mo` churn) compound efficiently.

### B. 7-Day Activation Is the #1 Retention Inflection Point
- Accounts that both **connect an integration** and **invite a teammate within 7 days** churn at **1.11%/mo** (`$6,702` est. LTV) vs. **8.08%/mo** (`$645` est. LTV) for unactivated accounts.
- `42%` of users who create a workspace never connect an integration within 7 days—making Step 3 our single largest product funnel leak.

### C. A/B Test Proves Self-Serve Guided Onboarding Works (With Segment Nuance)
- The randomized `guided_onboarding_v2` test (`n = 1,162`; SRM check **PASSED**, $p = 0.557$) increased **7-day activation by +12.89 pp** ($p < 0.0001$) and **60-day retention by +4.98 pp** ($p = 0.019$).
- **Crucial Slice Insight:** Retention gains come from self-serve **Starter (+7.76 pp, $p = 0.030$)** and **Pro (+4.65 pp directional)**. **Business (+1.10 pp, $p = 0.788$)** sees minimal incremental retention lift because white-glove CS calls already drive Business onboarding.

### D. Churn Is Predictable 30 Days in Advance
- Controlling for survivorship bias via a customer-month panel, accounts with **2+ slow (`>24h`) or unresolved tickets in 60 days** churn at **13.33%/mo** vs. **4.32%/mo** baseline (**3.1x**).
- Active days per 30d drop from **13.6** (healthy) to **6.0** *one full month before cancellation*, giving CS a reliable 30-day intervention lead time.

---

## 3. Prioritized FY27 Action Plan

| Priority | Initiative | Owner | Target KPI | Projected ARR Impact |
| :---: | :--- | :--- | :--- | :---: |
| **1** | **Reallocate 40% of Paid Social budget** to Organic SEO & Partner Referrals; enforce 7-day Activated-CPA bidding | Performance Marketing | Blended LTV:CAC `5.55x -> 6.8x+` | **+$171,900** |
| **2** | **Launch Automated 30-Day Churn Early-Warning Playbook** targeting the 203 High-Value At-Risk accounts (`Health < 48`) | Customer Success & Support | Save 35% of `$234K` At-Risk ARR | **+$82,000** |
| **3** | **Launch Month-3 Annual Upgrade Campaign** ("2 Months Free") for healthy Monthly Pro/Business accounts (`$941K` eligible ARR) | Lifecycle Marketing | Convert 18% of Monthly Pro/Business | **+$50,800** |
| **4** | **Ship `guided_onboarding_v2` to 100% of Starter & Pro** self-serve signups immediately | Product Growth | +6–8 pp 60-day retention | **+$45,000** |
| | **Total Quantified ARR Uplift** | | **+18.9% ARR Expansion** | **+$349,700** |

---

## 4. Next 30-Day Execution Milestones
1. **Week 1:** Flip feature flag for `guided_onboarding_v2` to 100% on Starter & Pro; pause bottom-quartile Paid Social ad sets.
2. **Week 2:** Wire SQL Health Score query (`04_rfm_and_customer_health.sql`) into daily Slack/CRM alerts for accounts dropping `>= 30%` MoM usage or breaching 24h ticket SLA.
3. **Week 3–4:** Launch Annual Upgrade in-app modal to tenured Monthly Pro/Business accounts (`Health >= 70`) and track 30/60-day cohort NRR recovery.
