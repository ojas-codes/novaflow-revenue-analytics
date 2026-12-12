/* NovaFlow Revenue & Retention Intelligence — Interactive BI Dashboard Engine */
(function () {
  "use strict";

  const DATA = window.NOVAFLOW_DATA;
  if (!DATA) {
    document.body.innerHTML = "<p style='padding:40px;color:#fff'>Missing dashboard_data.js. Run python run_all.py first.</p>";
    return;
  }

  // State
  const state = {
    channel: "ALL",
    plan: "ALL",
    billing: "ALL",
    cohortMetric: "logo_retention_pct",
    selectedSql: Object.keys(DATA.sql_queries)[0],
    atRiskSearch: "",
    activeTab: "overview",
  };

  // Formatters
  const fmtUSD = (v, dec = 0) =>
    "$" + Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const fmtUSDCompact = (v) => {
    const abs = Math.abs(v);
    if (abs >= 1e6) return (v < 0 ? "-" : "") + "$" + (abs / 1e6).toFixed(2) + "M";
    if (abs >= 1e3) return (v < 0 ? "-" : "") + "$" + (abs / 1e3).toFixed(1) + "K";
    return fmtUSD(v, 0);
  };
  const fmtNum = (v) => Number(v || 0).toLocaleString("en-US");
  const fmtPct = (v, dec = 1) => Number(v || 0).toFixed(dec) + "%";

  // Tooltip helpers
  const tooltip = document.getElementById("chart-tooltip");
  function showTooltip(evt, html) {
    tooltip.innerHTML = html;
    tooltip.classList.add("show");
    const pad = 14;
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    if (x + 260 > window.innerWidth) x = evt.clientX - 270;
    if (y + 140 > window.innerHeight) y = evt.clientY - 120;
    tooltip.style.left = x + "px";
    tooltip.style.top = y + "px";
  }
  function hideTooltip() {
    tooltip.classList.remove("show");
  }

  // Filter logic for dynamic slice MRR series
  function getFilteredMonthlySeries() {
    const isUnfiltered = state.channel === "ALL" && state.plan === "ALL" && state.billing === "ALL";
    if (isUnfiltered) {
      return { filtered: false, series: DATA.mrr_waterfall };
    }
    const byMonth = {};
    for (const r of DATA.slice_mrr) {
      if (state.channel !== "ALL" && r.acquisition_channel !== state.channel) continue;
      if (state.plan !== "ALL" && r.plan_tier !== state.plan) continue;
      if (state.billing !== "ALL" && r.billing_cycle !== state.billing) continue;
      if (!byMonth[r.billing_month]) {
        byMonth[r.billing_month] = {
          billing_month: r.billing_month,
          ending_customers: 0,
          churned_customers: 0,
          ending_mrr: 0,
          expansion_mrr: 0,
          contraction_mrr: 0,
        };
      }
      const m = byMonth[r.billing_month];
      m.ending_customers += r.active_customers;
      m.churned_customers += r.churned_customers;
      m.ending_mrr += r.ending_mrr;
      m.expansion_mrr += r.expansion_mrr;
      m.contraction_mrr += r.contraction_mrr;
    }
    const months = Object.keys(byMonth).sort();
    const series = months.map((bm, i) => {
      const cur = byMonth[bm];
      const prev = i > 0 ? byMonth[months[i - 1]] : null;
      const startCust = prev ? prev.ending_customers : 0;
      const startMrr = prev ? prev.ending_mrr : 0;
      const logoChurn = startCust > 0 ? (100 * cur.churned_customers) / startCust : 0;
      return {
        billing_month: bm,
        ending_customers: cur.ending_customers,
        churned_customers: cur.churned_customers,
        ending_mrr: Math.round(cur.ending_mrr * 100) / 100,
        annualized_arr: Math.round(cur.ending_mrr * 12 * 100) / 100,
        expansion_mrr: Math.round(cur.expansion_mrr * 100) / 100,
        contraction_mrr: Math.round(cur.contraction_mrr * 100) / 100,
        net_new_mrr: Math.round((cur.ending_mrr - startMrr) * 100) / 100,
        monthly_logo_churn_pct: Math.round(logoChurn * 100) / 100,
        nrr_pct: null,
      };
    });
    return { filtered: true, series };
  }

  // -------------------------------------------------------------------------
  // Render Tab 1: Executive Overview
  // -------------------------------------------------------------------------
  function renderOverview() {
    const { filtered, series } = getFilteredMonthlySeries();
    const banner = document.getElementById("filter-banner");
    if (filtered) {
      const parts = [];
      if (state.channel !== "ALL") parts.push(`Channel: <strong>${state.channel}</strong>`);
      if (state.plan !== "ALL") parts.push(`Plan: <strong>${state.plan}</strong>`);
      if (state.billing !== "ALL") parts.push(`Billing: <strong>${state.billing}</strong>`);
      document.getElementById("filter-banner-text").innerHTML =
        `Active Slice Filter &rarr; ${parts.join(" &middot; ")} (KPIs & MRR trajectory dynamically recomputed)`;
      banner.classList.add("visible");
    } else {
      banner.classList.remove("visible");
    }

    const latest = series[series.length - 1] || { ending_mrr: 0, annualized_arr: 0, ending_customers: 0, monthly_logo_churn_pct: 0 };
    const prevYr = series.length >= 13 ? series[series.length - 13] : null;
    const yoy = prevYr && prevYr.annualized_arr > 0
      ? ((latest.annualized_arr - prevYr.annualized_arr) / prevYr.annualized_arr) * 100
      : 0;
    const last6 = series.slice(-6);
    const avgChurn6m = last6.length ? last6.reduce((s, r) => s + r.monthly_logo_churn_pct, 0) / last6.length : 0;
    const arpa = latest.ending_customers > 0 ? latest.ending_mrr / latest.ending_customers : 0;

    const k = DATA.kpis;
    const kpiHtml = `
      <div class="kpi-card">
        <div class="kpi-label">Annualized ARR (Dec 2026)</div>
        <div class="kpi-value">${fmtUSDCompact(latest.annualized_arr)}</div>
        <div class="kpi-sub">
          <span class="badge badge-green">+${yoy.toFixed(1)}% YoY</span>
          <span>MRR ${fmtUSDCompact(latest.ending_mrr)}</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Active Accounts &amp; ARPA</div>
        <div class="kpi-value">${fmtNum(latest.ending_customers)}</div>
        <div class="kpi-sub">
          <span class="badge badge-accent">${fmtUSD(arpa, 2)} / mo</span>
          <span>Avg Revenue / Account</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">6M Avg Monthly Churn</div>
        <div class="kpi-value">${fmtPct(avgChurn6m, 2)}</div>
        <div class="kpi-sub">
          <span class="badge ${avgChurn6m > 4 ? "badge-amber" : "badge-green"}">${filtered ? "Filtered Slice" : "NRR " + k.avg_nrr_6m_pct + "%"}</span>
          <span>${filtered ? "Logo churn rate" : "GRR " + k.avg_grr_6m_pct + "%"}</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Blended LTV : CAC</div>
        <div class="kpi-value">${k.blended_ltv_cac}x</div>
        <div class="kpi-sub">
          <span class="badge badge-green">LTV ${fmtUSD(k.blended_ltv_usd)}</span>
          <span>CAC ${fmtUSD(k.blended_cac_usd)}</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">At-Risk High-Value ARR</div>
        <div class="kpi-value" style="color:var(--red)">${fmtUSDCompact(k.at_risk_hv_arr)}</div>
        <div class="kpi-sub">
          <span class="badge badge-red">${k.at_risk_hv_accounts} Accounts</span>
          <span>Health Score &lt; 48</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Quantified Growth Opportunity</div>
        <div class="kpi-value" style="color:var(--green)">+${fmtUSDCompact(k.total_projected_arr_uplift)}</div>
        <div class="kpi-sub">
          <span class="badge badge-green">4 Initiatives</span>
          <span>Data-backed ARR upside</span>
        </div>
      </div>
    `;
    document.getElementById("overview-kpis").innerHTML = kpiHtml;

    drawMrrTrendChart("chart-mrr-trend", series);
    drawMrrWaterfallChart("chart-mrr-waterfall", DATA.mrr_waterfall.slice(-12));
    renderChannelTable();
    renderFunnelCard();
  }

  function drawMrrTrendChart(containerId, series) {
    const el = document.getElementById(containerId);
    if (!series.length) {
      el.innerHTML = "<p style='color:var(--text-muted)'>No records match this filter slice.</p>";
      return;
    }
    const W = 720, H = 265, padL = 56, padR = 18, padT = 18, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxVal = Math.max(...series.map((d) => d.ending_mrr), 100) * 1.12;

    const xOf = (i) => padL + (series.length === 1 ? plotW / 2 : (i / (series.length - 1)) * plotW);
    const yOf = (v) => padT + plotH - (v / maxVal) * plotH;

    let grid = "";
    for (let t = 0; t <= 4; t++) {
      const val = (maxVal * t) / 4;
      const y = yOf(val);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="3 4"/>`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-dim)">${fmtUSDCompact(val)}</text>`;
    }

    const pts = series.map((d, i) => `${xOf(i).toFixed(1)},${yOf(d.ending_mrr).toFixed(1)}`);
    const areaPath = `M ${xOf(0)},${padT + plotH} L ${pts.join(" L ")} L ${xOf(series.length - 1)},${padT + plotH} Z`;
    const linePath = `M ${pts.join(" L ")}`;

    let labels = "";
    const step = Math.max(1, Math.ceil(series.length / 8));
    series.forEach((d, i) => {
      if (i % step === 0 || i === series.length - 1) {
        labels += `<text x="${xOf(i)}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="var(--text-dim)">${d.billing_month}</text>`;
      }
    });

    let dots = "";
    series.forEach((d, i) => {
      dots += `<circle class="mrr-pt" data-idx="${i}" cx="${xOf(i)}" cy="${yOf(d.ending_mrr)}" r="4.5" fill="var(--accent)" stroke="var(--bg-card)" stroke-width="2" style="cursor:pointer"/>`;
    });

    el.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly Recurring Revenue growth trend">
        <defs>
          <linearGradient id="mrrGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        ${grid}
        <path d="${areaPath}" fill="url(#mrrGrad)"/>
        <path d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linejoin="round"/>
        ${labels}
        ${dots}
      </svg>
    `;

    el.querySelectorAll(".mrr-pt").forEach((c) => {
      c.addEventListener("mousemove", (e) => {
        const d = series[Number(c.dataset.idx)];
        showTooltip(
          e,
          `<strong>${d.billing_month}</strong><br>
           Ending MRR: <strong>${fmtUSD(d.ending_mrr, 0)}</strong><br>
           Annualized ARR: ${fmtUSDCompact(d.annualized_arr)}<br>
           Active Accounts: ${fmtNum(d.ending_customers)}<br>
           Monthly Logo Churn: ${fmtPct(d.monthly_logo_churn_pct, 2)}`
        );
      });
      c.addEventListener("mouseleave", hideTooltip);
    });
  }

  function drawMrrWaterfallChart(containerId, rows) {
    const el = document.getElementById(containerId);
    const W = 520, H = 265, padL = 50, padR = 14, padT = 18, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;

    const maxPos = Math.max(...rows.map((r) => r.new_mrr + r.expansion_mrr), 1000) * 1.12;
    const maxNeg = Math.max(...rows.map((r) => r.churned_mrr + r.contraction_mrr), 1000) * 1.18;
    const span = maxPos + maxNeg;
    const zeroY = padT + (maxPos / span) * plotH;
    const scaleY = (v) => (v / span) * plotH;

    let bars = `<line x1="${padL}" y1="${zeroY}" x2="${W - padR}" y2="${zeroY}" stroke="var(--border-strong)" stroke-width="1.2"/>`;
    bars += `<text x="${padL - 6}" y="${padT + 8}" text-anchor="end" font-size="10.5" fill="var(--text-dim)">+${fmtUSDCompact(maxPos)}</text>`;
    bars += `<text x="${padL - 6}" y="${zeroY + 4}" text-anchor="end" font-size="10.5" fill="var(--text-dim)">$0</text>`;
    bars += `<text x="${padL - 6}" y="${padT + plotH}" text-anchor="end" font-size="10.5" fill="var(--text-dim)">-${fmtUSDCompact(maxNeg)}</text>`;

    const colW = plotW / rows.length;
    const bw = Math.max(10, colW * 0.58);

    rows.forEach((r, i) => {
      const cx = padL + i * colW + (colW - bw) / 2;
      const hNew = scaleY(r.new_mrr);
      const hExp = scaleY(r.expansion_mrr);
      const hChurn = scaleY(r.churned_mrr + r.contraction_mrr);

      bars += `<rect class="wf-bar" data-idx="${i}" x="${cx}" y="${zeroY - hNew}" width="${bw}" height="${hNew}" rx="2" fill="var(--accent)" style="cursor:pointer"/>`;
      bars += `<rect class="wf-bar" data-idx="${i}" x="${cx}" y="${zeroY - hNew - hExp}" width="${bw}" height="${hExp}" rx="2" fill="var(--green)" style="cursor:pointer"/>`;
      bars += `<rect class="wf-bar" data-idx="${i}" x="${cx}" y="${zeroY}" width="${bw}" height="${hChurn}" rx="2" fill="var(--red)" opacity="0.88" style="cursor:pointer"/>`;

      if (i % 2 === 0 || i === rows.length - 1) {
        bars += `<text x="${cx + bw / 2}" y="${H - 10}" text-anchor="middle" font-size="10" fill="var(--text-dim)">${r.billing_month.slice(2)}</text>`;
      }
    });

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="MRR Movement Components">${bars}</svg>`;
    el.querySelectorAll(".wf-bar").forEach((b) => {
      b.addEventListener("mousemove", (e) => {
        const r = rows[Number(b.dataset.idx)];
        showTooltip(
          e,
          `<strong>${r.billing_month} MRR Bridge</strong><br>
           New MRR: <span style="color:var(--accent)">+${fmtUSD(r.new_mrr)}</span><br>
           Expansion: <span style="color:var(--green)">+${fmtUSD(r.expansion_mrr)}</span><br>
           Churned + Contraction: <span style="color:var(--red)">-${fmtUSD(r.churned_mrr + r.contraction_mrr)}</span><br>
           <strong>Net New MRR: ${r.net_new_mrr >= 0 ? "+" : ""}${fmtUSD(r.net_new_mrr)}</strong>`
        );
      });
      b.addEventListener("mouseleave", hideTooltip);
    });
  }

  function renderChannelTable() {
    const tbody = document.getElementById("channel-econ-tbody");
    tbody.innerHTML = DATA.channel_unit_economics
      .map((r) => {
        const badgeCls = r.ltv_to_cac_ratio >= 5 ? "badge-green" : r.ltv_to_cac_ratio >= 3 ? "badge-amber" : "badge-red";
        const verdict = r.ltv_to_cac_ratio >= 5 ? "Scale Up" : r.ltv_to_cac_ratio >= 3 ? "Optimize" : "Cut / Reallocate";
        return `
          <tr>
            <td><strong>${r.acquisition_channel}</strong></td>
            <td class="num">${fmtNum(r.total_customers)}</td>
            <td class="num">${fmtPct(r.activation_rate_pct, 1)}</td>
            <td class="num">${fmtUSD(r.avg_cac_usd, 0)}</td>
            <td class="num">${fmtUSD(r.estimated_ltv_usd, 0)}</td>
            <td class="num"><span class="badge ${badgeCls}">${r.ltv_to_cac_ratio.toFixed(2)}x</span></td>
            <td class="num">${r.cac_payback_months.toFixed(1)} mo</td>
            <td class="num">${fmtPct(r.monthly_churn_rate_pct, 2)}</td>
            <td><span class="badge ${badgeCls}">${verdict}</span></td>
          </tr>
        `;
      })
      .join("");
  }

  function renderFunnelCard() {
    const f = DATA.onboarding_funnel.overall;
    const steps = [
      { label: "1. Signed Up", val: f.signed_up, color: "var(--accent)" },
      { label: "2. Created Workspace", val: f.created_workspace, color: "#818cf8" },
      { label: "3. Connected Integration (<=7d)", val: f.connected_integration_7d, color: "var(--amber)" },
      { label: "4. Invited Teammate (Activated)", val: f.invited_teammate_7d, color: "var(--green)" },
    ];
    const html = steps
      .map((s) => {
        const pct = (100 * s.val) / f.signed_up;
        return `
          <div class="bar-row">
            <div class="bar-row-top">
              <span>${s.label}</span>
              <span><strong>${fmtNum(s.val)}</strong> (${pct.toFixed(1)}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${s.color}"></div>
            </div>
          </div>
        `;
      })
      .join("");
    document.getElementById("funnel-bars").innerHTML = html;
  }

  // -------------------------------------------------------------------------
  // Render Tab 2: Cohort Retention & LTV
  // -------------------------------------------------------------------------
  function renderCohorts() {
    const metric = state.cohortMetric;
    const byCohort = {};
    for (const r of DATA.cohort_matrix) {
      if (!byCohort[r.cohort_month]) byCohort[r.cohort_month] = { size: r.cohort_customers, cells: {} };
      byCohort[r.cohort_month].cells[r.months_since_signup] = r;
    }
    // Display 14 cohorts with meaningful tenure (2025-01 to 2026-06)
    const cohortMonths = Object.keys(byCohort).sort().slice(0, 16);
    const maxM = 12;

    let thead = `<tr><th style="text-align:left">Cohort</th><th>Signups</th>`;
    for (let m = 0; m <= maxM; m++) thead += `<th>M${m}</th>`;
    thead += `</tr>`;

    const colorFor = (pct) => {
      if (metric === "net_dollar_retention_pct") {
        if (pct >= 100) return "rgba(16, 185, 129, 0.42)";
        if (pct >= 85) return "rgba(16, 185, 129, 0.25)";
        if (pct >= 70) return "rgba(99, 102, 241, 0.26)";
        if (pct >= 55) return "rgba(245, 158, 11, 0.26)";
        return "rgba(244, 63, 94, 0.28)";
      }
      if (pct >= 90) return "rgba(16, 185, 129, 0.40)";
      if (pct >= 75) return "rgba(16, 185, 129, 0.24)";
      if (pct >= 60) return "rgba(99, 102, 241, 0.24)";
      if (pct >= 48) return "rgba(245, 158, 11, 0.24)";
      return "rgba(244, 63, 94, 0.28)";
    };

    let tbody = "";
    for (const cm of cohortMonths) {
      const c = byCohort[cm];
      tbody += `<tr><td class="cohort-label">${cm}</td><td>${c.size}</td>`;
      for (let m = 0; m <= maxM; m++) {
        const cell = c.cells[m];
        if (!cell) {
          tbody += `<td style="color:var(--text-dim)">—</td>`;
        } else {
          const val = cell[metric];
          tbody += `<td><div class="heat-cell" style="background:${colorFor(val)};padding:5px 4px">${val.toFixed(0)}%</div></td>`;
        }
      }
      tbody += `</tr>`;
    }
    document.getElementById("cohort-table").innerHTML = `<thead>${thead}</thead><tbody>${tbody}</tbody>`;

    // Average retention curve (M0..M12)
    const curve = [];
    for (let m = 0; m <= maxM; m++) {
      const valsLogo = [];
      const valsNdr = [];
      for (const cm of Object.keys(byCohort)) {
        const cell = byCohort[cm].cells[m];
        if (cell) {
          valsLogo.push(cell.logo_retention_pct);
          valsNdr.push(cell.net_dollar_retention_pct);
        }
      }
      if (valsLogo.length) {
        curve.push({
          m,
          logo: valsLogo.reduce((a, b) => a + b, 0) / valsLogo.length,
          ndr: valsNdr.reduce((a, b) => a + b, 0) / valsNdr.length,
        });
      }
    }
    drawRetentionCurve("chart-retention-curve", curve);
  }

  function drawRetentionCurve(containerId, curve) {
    const el = document.getElementById(containerId);
    const W = 820, H = 240, padL = 48, padR = 20, padT = 16, padB = 30;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xOf = (m) => padL + (m / 12) * plotW;
    const yOf = (v) => padT + plotH - (Math.min(115, v) / 115) * plotH;

    let grid = "";
    for (const v of [0, 25, 50, 75, 100]) {
      const y = yOf(v);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${v === 100 ? "none" : "3 4"}"/>`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="var(--text-dim)">${v}%</text>`;
    }

    const pLogo = curve.map((c) => `${xOf(c.m)},${yOf(c.logo)}`).join(" L ");
    const pNdr = curve.map((c) => `${xOf(c.m)},${yOf(c.ndr)}`).join(" L ");

    let xLabels = "";
    let dots = "";
    curve.forEach((c) => {
      xLabels += `<text x="${xOf(c.m)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="var(--text-dim)">M${c.m}</text>`;
      dots += `<circle class="ret-pt" data-m="${c.m}" cx="${xOf(c.m)}" cy="${yOf(c.ndr)}" r="4.5" fill="var(--green)" style="cursor:pointer"/>`;
      dots += `<circle class="ret-pt" data-m="${c.m}" cx="${xOf(c.m)}" cy="${yOf(c.logo)}" r="4.5" fill="var(--accent)" style="cursor:pointer"/>`;
    });

    el.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Average Logo vs Net Dollar Retention Curve">
        ${grid}
        <path d="M ${pNdr}" fill="none" stroke="var(--green)" stroke-width="2.6"/>
        <path d="M ${pLogo}" fill="none" stroke="var(--accent)" stroke-width="2.6"/>
        ${xLabels}
        ${dots}
      </svg>
    `;
    el.querySelectorAll(".ret-pt").forEach((pt) => {
      pt.addEventListener("mousemove", (e) => {
        const c = curve[Number(pt.dataset.m)];
        showTooltip(
          e,
          `<strong>Month ${c.m} Post-Signup</strong><br>
           Avg Net Dollar Retention: <strong style="color:var(--green)">${c.ndr.toFixed(1)}%</strong><br>
           Avg Logo Retention: <strong style="color:var(--accent)">${c.logo.toFixed(1)}%</strong>`
        );
      });
      pt.addEventListener("mouseleave", hideTooltip);
    });
  }

  // -------------------------------------------------------------------------
  // Render Tab 3: Churn Diagnostics & At-Risk Radar
  // -------------------------------------------------------------------------
  function renderDriverBars(containerId, rows, maxVal) {
    const el = document.getElementById(containerId);
    el.innerHTML = rows
      .map((r) => {
        const pct = Math.min(100, (r.monthly_churn_pct / maxVal) * 100);
        const col = r.monthly_churn_pct >= 8 ? "var(--red)" : r.monthly_churn_pct >= 4 ? "var(--amber)" : "var(--green)";
        const extra = r.est_ltv ? ` &middot; Est. LTV ${fmtUSD(r.est_ltv)}` : ` &middot; Avg MRR ${fmtUSD(r.avg_mrr)}`;
        return `
          <div class="bar-row">
            <div class="bar-row-top">
              <span><strong>${r.segment}</strong> <span style="color:var(--text-muted);font-size:12px">${extra}</span></span>
              <span style="font-weight:700;color:${col}">${r.monthly_churn_pct.toFixed(2)}% / mo</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${col}"></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderChurnDiagnostics() {
    const cd = DATA.churn_drivers;
    renderDriverBars("driver-activation", cd.by_activation, 10);
    renderDriverBars("driver-billing", cd.by_billing, 10);
    renderDriverBars("driver-friction", cd.by_friction, 16);

    // Usage Decay Chart
    const decayEl = document.getElementById("driver-usage-decay");
    decayEl.innerHTML = cd.usage_decay
      .map((d, idx) => {
        const pct = (d.avg_active_days / 16) * 100;
        const col = idx === 0 ? "var(--green)" : idx === 1 ? "var(--accent)" : idx === 2 ? "var(--amber)" : "var(--red)";
        return `
          <div class="bar-row">
            <div class="bar-row-top">
              <span><strong>${d.cohort}</strong></span>
              <span><strong>${d.avg_active_days.toFixed(1)}</strong> active days / 30d</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${Math.min(100, pct).toFixed(1)}%;background:${col}"></div>
            </div>
          </div>
        `;
      })
      .join("");

    // Segment Summary Cards
    document.getElementById("health-segments").innerHTML = DATA.customer_health.segment_summary
      .map((s) => {
        const col = s.segment.includes("At-Risk")
          ? "var(--red)"
          : s.segment === "Champions"
          ? "var(--green)"
          : s.segment === "Healthy Loyal"
          ? "var(--accent)"
          : "var(--amber)";
        return `
          <div class="kpi-card">
            <div class="kpi-label">${s.segment}</div>
            <div class="kpi-value" style="color:${col}">${fmtUSDCompact(s.arr_usd)}</div>
            <div class="kpi-sub">
              <span>${fmtNum(s.accounts)} accounts</span>
              <span>&middot; Avg Health ${s.avg_health}/100</span>
            </div>
          </div>
        `;
      })
      .join("");

    renderAtRiskTable();
  }

  function renderAtRiskTable() {
    const q = state.atRiskSearch.trim().toLowerCase();
    const rows = DATA.customer_health.top_at_risk.filter(
      (r) =>
        !q ||
        r.company_name.toLowerCase().includes(q) ||
        r.customer_id.toLowerCase().includes(q) ||
        r.plan_tier.toLowerCase().includes(q) ||
        r.acquisition_channel.toLowerCase().includes(q)
    );
    document.getElementById("at-risk-tbody").innerHTML = rows
      .map((r) => {
        const play =
          r.bad_tickets_60d >= 1
            ? "Escalate SLA & Tech Review"
            : r.usage_mom_delta_pct <= -30
            ? "Executive Check-in (Usage Drop)"
            : "Guided Re-Onboarding";
        return `
          <tr>
            <td><code>${r.customer_id}</code></td>
            <td><strong>${r.company_name}</strong></td>
            <td>${r.plan_tier} (${r.billing_cycle})</td>
            <td>${r.acquisition_channel}</td>
            <td class="num"><strong>${fmtUSD(r.arr_usd, 0)}</strong></td>
            <td class="num">${r.active_days_30d}d (${r.usage_mom_delta_pct >= 0 ? "+" : ""}${r.usage_mom_delta_pct}%)</td>
            <td class="num">${r.bad_tickets_60d}</td>
            <td class="num"><span class="badge badge-red">${r.health_score}/100</span></td>
            <td><span class="badge badge-amber">${play}</span></td>
          </tr>
        `;
      })
      .join("");
  }

  // -------------------------------------------------------------------------
  // Render Tab 4: A/B Experiment Lab
  // -------------------------------------------------------------------------
  function renderAbLab() {
    const ab = DATA.ab_experiment;
    const srm = ab.srm;
    const act = ab.overall.activation_7d;
    const ret = ab.overall.retention_60d;
    const mrr = ab.overall.mrr_60d;

    document.getElementById("ab-kpis").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Sample Ratio Mismatch (SRM)</div>
        <div class="kpi-value" style="color:${srm.passed ? "var(--green)" : "var(--red)"}">${srm.passed ? "PASSED" : "FAILED"}</div>
        <div class="kpi-sub">
          <span>Control ${srm.control_n} (${srm.control_share_pct}%) vs Trt ${srm.treatment_n} (${srm.treatment_share_pct}%)</span>
          <span>&chi;&sup2; p = ${srm.p_value}</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Primary: 7-Day Activation Lift</div>
        <div class="kpi-value" style="color:var(--green)">+${act.abs_lift_pp} pp</div>
        <div class="kpi-sub">
          <span class="badge badge-green">p = ${act.p_value < 0.0001 ? "< 0.0001" : act.p_value}</span>
          <span>${act.control_rate_pct}% &rarr; ${act.treatment_rate_pct}% (+${act.rel_lift_pct}% rel)</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">North Star: 60-Day Retention</div>
        <div class="kpi-value" style="color:var(--green)">+${ret.abs_lift_pp} pp</div>
        <div class="kpi-sub">
          <span class="badge ${ret.significant_95 ? "badge-green" : "badge-amber"}">p = ${ret.p_value.toFixed(4)}</span>
          <span>${ret.control_rate_pct}% &rarr; ${ret.treatment_rate_pct}%</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Guardrail: Day-60 MRR / Signup</div>
        <div class="kpi-value">${mrr.diff >= 0 ? "+" : ""}${fmtUSD(mrr.diff, 2)}</div>
        <div class="kpi-sub">
          <span>Control ${fmtUSD(mrr.control_mean, 2)} vs Trt ${fmtUSD(mrr.treatment_mean, 2)}</span>
          <span>Welch t p = ${mrr.p_value.toFixed(3)}</span>
        </div>
      </div>
    `;

    // Segment Table
    const rows = [
      { label: "All Plans (Overall)", act: act, ret: ret },
      ...ab.by_plan.map((p) => ({ label: p.plan_tier, act: p.activation_7d, ret: p.retention_60d })),
    ];

    document.getElementById("ab-plan-tbody").innerHTML = rows
      .map((r) => {
        const actSig = r.act.significant_95
          ? `<span class="badge badge-green">Sig (p=${r.act.p_value < 0.001 ? "<0.001" : r.act.p_value.toFixed(3)})</span>`
          : `<span class="badge badge-amber">NS (p=${r.act.p_value.toFixed(3)})</span>`;
        const retSig = r.ret.significant_95
          ? `<span class="badge badge-green">Sig (p=${r.ret.p_value.toFixed(3)})</span>`
          : `<span class="badge badge-amber">NS (p=${r.ret.p_value.toFixed(3)})</span>`;
        return `
          <tr>
            <td><strong>${r.label}</strong></td>
            <td class="num">${r.act.control_n + r.act.treatment_n}</td>
            <td class="num">${r.act.control_rate_pct}% &rarr; <strong>${r.act.treatment_rate_pct}%</strong></td>
            <td class="num" style="color:var(--green)"><strong>+${r.act.abs_lift_pp} pp</strong></td>
            <td>${actSig}</td>
            <td class="num">${r.ret.control_rate_pct}% &rarr; <strong>${r.ret.treatment_rate_pct}%</strong></td>
            <td class="num"><strong>+${r.ret.abs_lift_pp} pp</strong> [${r.ret.ci95_low_pp}, ${r.ret.ci95_high_pp}]</td>
            <td>${retSig}</td>
          </tr>
        `;
      })
      .join("");

    // Forest Plot of 95% Confidence Intervals for Activation & 60d Retention
    drawForestPlot("chart-ab-forest", rows);
  }

  function drawForestPlot(containerId, rows) {
    const el = document.getElementById(containerId);
    const W = 720, rowH = 54, padL = 155, padR = 30, padT = 24, padB = 30;
    const H = padT + rows.length * rowH + padB;
    const minX = -10, maxX = 30;
    const xOf = (v) => padL + ((v - minX) / (maxX - minX)) * (W - padL - padR);

    let svg = "";
    for (const tick of [-10, 0, 10, 20, 30]) {
      const x = xOf(tick);
      svg += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${H - padB}" stroke="${tick === 0 ? "var(--red)" : "var(--border)"}" stroke-dasharray="${tick === 0 ? "4 3" : "2 4"}" stroke-width="${tick === 0 ? 1.5 : 1}"/>`;
      svg += `<text x="${x}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--text-dim)">${tick > 0 ? "+" + tick : tick} pp</text>`;
    }

    rows.forEach((r, i) => {
      const cy = padT + i * rowH + rowH / 2;
      svg += `<text x="${padL - 12}" y="${cy + 4}" text-anchor="end" font-size="12.5" font-weight="600" fill="var(--text)">${r.label}</text>`;

      // Activation 95% CI bar (upper line)
      const y1 = cy - 9;
      svg += `<line x1="${xOf(r.act.ci95_low_pp)}" y1="${y1}" x2="${xOf(r.act.ci95_high_pp)}" y2="${y1}" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>`;
      svg += `<circle cx="${xOf(r.act.abs_lift_pp)}" cy="${y1}" r="5" fill="var(--accent)"/>`;

      // Retention 95% CI bar (lower line)
      const y2 = cy + 9;
      const retCol = r.ret.significant_95 ? "var(--green)" : "var(--amber)";
      svg += `<line x1="${xOf(r.ret.ci95_low_pp)}" y1="${y2}" x2="${xOf(r.ret.ci95_high_pp)}" y2="${y2}" stroke="${retCol}" stroke-width="3" stroke-linecap="round"/>`;
      svg += `<circle cx="${xOf(r.ret.abs_lift_pp)}" cy="${y2}" r="5" fill="${retCol}"/>`;
    });

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="95 percent confidence intervals for A/B test lifts">${svg}</svg>`;
  }

  // -------------------------------------------------------------------------
  // Render Tab 5: SQL & Data Lineage Explorer
  // -------------------------------------------------------------------------
  function renderSqlAndQuality() {
    const dq = DATA.data_quality;
    document.getElementById("dq-tables-tbody").innerHTML = Object.entries(dq.tables)
      .map(
        ([tbl, s]) => `
        <tr>
          <td><code>${tbl}</code></td>
          <td class="num">${fmtNum(s.raw_rows)}</td>
          <td class="num"><strong>${fmtNum(s.clean_rows)}</strong></td>
          <td class="num">${fmtNum(s.dropped_rows)}</td>
          <td><span class="badge badge-green">Validated</span></td>
        </tr>
      `
      )
      .join("");

    document.getElementById("dq-issues-tbody").innerHTML = dq.issues_remediated
      .map((iss) => {
        const cls = iss.severity === "Critical" ? "badge-red" : iss.severity === "High" ? "badge-amber" : "badge-accent";
        return `
          <tr>
            <td><code>${iss.table}</code></td>
            <td>${iss.issue}</td>
            <td class="num"><strong>${fmtNum(iss.count)}</strong></td>
            <td><span class="badge ${cls}">${iss.severity}</span></td>
          </tr>
        `;
      })
      .join("");

    const sqlFiles = Object.keys(DATA.sql_queries);
    const listEl = document.getElementById("sql-file-list");
    listEl.innerHTML = sqlFiles
      .map(
        (fn) => `
        <button class="sql-item ${fn === state.selectedSql ? "active" : ""}" data-sql="${fn}">${fn}</button>
      `
      )
      .join("");
    listEl.querySelectorAll(".sql-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSql = btn.dataset.sql;
        renderSqlAndQuality();
      });
    });

    document.getElementById("sql-code-title").textContent = "sql/" + state.selectedSql;
    document.getElementById("sql-code-viewer").textContent = DATA.sql_queries[state.selectedSql];
  }

  // -------------------------------------------------------------------------
  // Render Tab 6: Executive Recommendations
  // -------------------------------------------------------------------------
  function renderRecommendations() {
    const total = DATA.kpis.total_projected_arr_uplift;
    const pctOfArr = (100 * total) / DATA.kpis.annualized_arr;
    document.getElementById("rec-total-headline").innerHTML = `
      +${fmtUSD(total, 0)} Projected Annual ARR Uplift
      <span class="badge badge-green" style="margin-left:8px">+${pctOfArr.toFixed(1)}% of Current ARR</span>
    `;

    document.getElementById("rec-cards-container").innerHTML = DATA.recommendations
      .map(
        (rec) => `
        <div class="rec-card">
          <div>
            <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap">
              <span class="badge badge-accent">${rec.id}</span>
              <span class="badge badge-amber">Owner: ${rec.owner}</span>
              <span class="badge badge-green">Effort: ${rec.effort}</span>
            </div>
            <h3 style="margin:0 0 8px;font-size:16.5px">${rec.title}</h3>
            <p style="margin:0 0 8px;font-size:13.5px;color:var(--text-muted)"><strong>Data Evidence:</strong> ${rec.evidence}</p>
            <p style="margin:0;font-size:13.5px"><strong>Recommended Action:</strong> ${rec.action}</p>
          </div>
          <div class="rec-impact">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:4px">Projected Impact</div>
            <div class="rec-impact-val">+${fmtUSDCompact(rec.projected_arr_impact)}</div>
            <div style="font-size:12px;color:var(--text-muted)">Annualized ARR</div>
          </div>
        </div>
      `
      )
      .join("");
  }

  // -------------------------------------------------------------------------
  // Wire Up Events & Controls
  // -------------------------------------------------------------------------
  function populateFilters() {
    const channels = [...new Set(DATA.channel_unit_economics.map((r) => r.acquisition_channel))].sort();
    const chSel = document.getElementById("filter-channel");
    channels.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      chSel.appendChild(opt);
    });

    chSel.addEventListener("change", (e) => {
      state.channel = e.target.value;
      renderOverview();
    });
    document.getElementById("filter-plan").addEventListener("change", (e) => {
      state.plan = e.target.value;
      renderOverview();
    });
    document.getElementById("filter-billing").addEventListener("change", (e) => {
      state.billing = e.target.value;
      renderOverview();
    });
    document.getElementById("reset-filters-btn").addEventListener("click", () => {
      state.channel = "ALL";
      state.plan = "ALL";
      state.billing = "ALL";
      document.getElementById("filter-channel").value = "ALL";
      document.getElementById("filter-plan").value = "ALL";
      document.getElementById("filter-billing").value = "ALL";
      renderOverview();
    });

    // Cohort toggle
    document.getElementById("cohort-metric-select").addEventListener("change", (e) => {
      state.cohortMetric = e.target.value;
      renderCohorts();
    });

    // At-risk search
    document.getElementById("at-risk-search").addEventListener("input", (e) => {
      state.atRiskSearch = e.target.value;
      renderAtRiskTable();
    });

    // Copy SQL button
    document.getElementById("copy-sql-btn").addEventListener("click", () => {
      const txt = DATA.sql_queries[state.selectedSql];
      if (navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(() => {
          const btn = document.getElementById("copy-sql-btn");
          btn.textContent = "Copied!";
          setTimeout(() => (btn.textContent = "Copy SQL"), 1500);
        });
      }
    });

    // Theme toggle
    document.getElementById("theme-toggle").addEventListener("click", () => {
      const html = document.documentElement;
      const next = html.getAttribute("data-theme") === "light" ? "dark" : "light";
      html.setAttribute("data-theme", next);
      document.getElementById("theme-toggle").textContent = next === "light" ? "Dark Mode" : "Light Mode";
    });

    // Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        state.activeTab = target;
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + target));
      });
    });
  }

  // Init
  populateFilters();
  renderOverview();
  renderCohorts();
  renderChurnDiagnostics();
  renderAbLab();
  renderSqlAndQuality();
  renderRecommendations();
})();
