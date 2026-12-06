(() => {
  "use strict";

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const storageKey = "bucks2bar-monthly-data-v1";
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });
  const tableBody = document.getElementById("month-rows");
  const chartCanvas = document.getElementById("monthly-chart");
  const chartEmpty = document.getElementById("chart-empty");
  const dataTab = document.getElementById("data-tab");
  const chartTab = document.getElementById("chart-tab");
  const dataPanel = document.getElementById("data-panel");
  const chartPanel = document.getElementById("chart-panel");
  const saveStatus = document.getElementById("save-status").querySelector("span");
  const downloadButton = document.getElementById("download-csv-button");
  const uploadButton = document.getElementById("upload-file-button");
  const uploadInput = document.getElementById("upload-file-input");
  const uploadStatus = document.getElementById("upload-status");
  let chart;

  function readSavedData() {
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed)) return [];
      return months.map((_, index) => {
        const row = parsed[index] || {};
        return {
          income: validAmount(row.income),
          expenses: validAmount(row.expenses),
        };
      });
    } catch (error) {
      console.warn("Could not load saved Bucks2Bar data.", error);
      return [];
    }
  }

  function validAmount(value) {
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : 0;
  }

  function renderRows(data) {
    tableBody.innerHTML = months.map((month, index) => `
      <tr>
        <td class="month-name"><span class="month-number">${String(index + 1).padStart(2, "0")}</span>${month}</td>
        <td>
          <label class="money-field">
            <span aria-hidden="true">$</span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputmode="decimal"
              placeholder="0.00"
              value="${data[index].income || ""}"
              data-month="${index}"
              data-kind="income"
              aria-label="${month} income in US dollars"
            />
          </label>
        </td>
        <td>
          <label class="money-field">
            <span aria-hidden="true">$</span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputmode="decimal"
              placeholder="0.00"
              value="${data[index].expenses || ""}"
              data-month="${index}"
              data-kind="expenses"
              aria-label="${month} expenses in US dollars"
            />
          </label>
        </td>
      </tr>
    `).join("");
  }

  function currentData() {
    return months.map((_, index) => {
      const income = tableBody.querySelector(`[data-month="${index}"][data-kind="income"]`);
      const expenses = tableBody.querySelector(`[data-month="${index}"][data-kind="expenses"]`);
      return {
        income: validAmount(income.value),
        expenses: validAmount(expenses.value),
      };
    });
  }

  function updateSummary(data) {
    const income = data.reduce((sum, month) => sum + month.income, 0);
    const expenses = data.reduce((sum, month) => sum + month.expenses, 0);
    document.getElementById("total-income").textContent = formatter.format(income);
    document.getElementById("total-expenses").textContent = formatter.format(expenses);
    document.getElementById("net-balance").textContent = formatter.format(income - expenses);
  }

  function updateChart(data) {
    const hasAmounts = data.some((month) => month.income > 0 || month.expenses > 0);
    chartEmpty.hidden = hasAmounts;
    if (!chart) return;

    chart.data.datasets[0].data = data.map((month) => month.income);
    chart.data.datasets[1].data = data.map((month) => month.expenses);
    chart.update("none");
  }

  function persist(data) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      saveStatus.textContent = "Saved in this browser";
    } catch (error) {
      saveStatus.textContent = "Could not save data";
      console.error("Could not save Bucks2Bar data.", error);
    }
  }

  function refresh() {
    const data = currentData();
    updateSummary(data);
    updateChart(data);
    persist(data);
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (character === '"') {
        if (quoted && text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (character === "," && !quoted) {
        row.push(cell.trim());
        cell = "";
      } else if ((character === "\n" || character === "\r") && !quoted) {
        if (character === "\r" && text[index + 1] === "\n") index += 1;
        row.push(cell.trim());
        if (row.some(Boolean)) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += character;
      }
    }

    if (quoted) throw new Error("The CSV file contains an unclosed quoted field.");
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    if (rows.length < 2) throw new Error("The CSV file has no monthly data rows.");

    const headers = rows[0].map((header) => header.replace(/^\uFEFF/, "").toLowerCase());
    const monthColumn = headers.indexOf("month");
    const incomeColumn = headers.indexOf("income");
    const expenseColumn = headers.indexOf("expense") >= 0
      ? headers.indexOf("expense")
      : headers.indexOf("expenses");
    if (monthColumn < 0 || incomeColumn < 0 || expenseColumn < 0) {
      throw new Error("CSV needs Month, Income, and Expense columns.");
    }

    const imported = currentData();
    const seenMonths = new Set();
    rows.slice(1).forEach((values) => {
      const monthName = (values[monthColumn] || "").toLowerCase();
      const monthIndex = months.findIndex((month) => month.toLowerCase() === monthName);
      if (monthIndex < 0) throw new Error(`Unknown month: ${values[monthColumn] || "(blank)"}.`);
      if (seenMonths.has(monthIndex)) throw new Error(`Duplicate month: ${months[monthIndex]}.`);

      const parseAmount = (value, label) => {
        const cleaned = (value || "").replace(/[$,\s]/g, "");
        const amount = Number(cleaned);
        if (!cleaned || !Number.isFinite(amount) || amount < 0) {
          throw new Error(`Invalid ${label} amount for ${months[monthIndex]}.`);
        }
        return amount;
      };

      imported[monthIndex] = {
        income: parseAmount(values[incomeColumn], "income"),
        expenses: parseAmount(values[expenseColumn], "expense"),
      };
      seenMonths.add(monthIndex);
    });

    return imported;
  }

  function importCsv(text) {
    const imported = parseCsv(text);
    imported.forEach((month, index) => {
      tableBody.querySelector(`[data-month="${index}"][data-kind="income"]`).value = month.income || "";
      tableBody.querySelector(`[data-month="${index}"][data-kind="expenses"]`).value = month.expenses || "";
    });
    refresh();
    uploadStatus.textContent = "CSV data imported into the monthly inputs.";
  }

  function downloadCsv() {
    const data = currentData();
    const lines = [
      "month,income,expense,savings",
      ...months.map((month, index) => {
        const values = data[index];
        return [
          month,
          values.income.toFixed(2),
          values.expenses.toFixed(2),
          (values.income - values.expenses).toFixed(2),
        ].join(",");
      }),
    ];
    const file = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "finances.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function setupChart() {
    if (typeof Chart === "undefined") {
      chartEmpty.hidden = false;
      chartEmpty.textContent = "The chart library could not load. Check your internet connection and reload.";
      return;
    }

    chart = new Chart(chartCanvas, {
      type: "bar",
      data: {
        labels: months.map((month) => month.slice(0, 3)),
        datasets: [
          {
            label: "Income",
            data: months.map(() => 0),
            backgroundColor: "#23845c",
            hoverBackgroundColor: "#176745",
            borderRadius: 4,
            maxBarThickness: 23,
          },
          {
            label: "Expenses",
            data: months.map(() => 0),
            backgroundColor: "#e89a51",
            hoverBackgroundColor: "#d7833b",
            borderRadius: 4,
            maxBarThickness: 23,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1c2822",
            padding: 11,
            displayColors: true,
            callbacks: {
              label: (context) => `${context.dataset.label}: ${formatter.format(context.parsed.y)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: "#89928c", font: { family: "DM Sans", size: 11 } },
          },
          y: {
            beginAtZero: true,
            border: { display: false, dash: [3, 4] },
            grid: { color: "#edf0ec", drawTicks: false },
            ticks: {
              color: "#89928c",
              padding: 10,
              font: { family: "DM Sans", size: 10 },
              callback: (value) => formatter.format(value),
            },
          },
        },
      },
    });
  }

  function activateTab(selectedTab) {
    const isData = selectedTab === dataTab;
    dataTab.setAttribute("aria-selected", String(isData));
    dataTab.tabIndex = isData ? 0 : -1;
    chartTab.setAttribute("aria-selected", String(!isData));
    chartTab.tabIndex = isData ? -1 : 0;
    dataPanel.hidden = !isData;
    chartPanel.hidden = isData;
    if (!isData && chart) chart.resize();
  }

  tableBody.addEventListener("input", refresh);
  downloadButton.addEventListener("click", downloadCsv);
  uploadButton.addEventListener("click", () => uploadInput.click());
  uploadInput.addEventListener("change", async () => {
    const file = uploadInput.files[0];
    if (!file) return;

    uploadStatus.textContent = "";
    if (file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf") {
      uploadStatus.textContent = "PDF selected. PDF files are accepted but not imported.";
      uploadInput.value = "";
      return;
    }

    try {
      importCsv(await file.text());
    } catch (error) {
      uploadStatus.textContent = error.message || "Could not read the selected CSV file.";
    } finally {
      uploadInput.value = "";
    }
  });
  dataTab.addEventListener("click", () => activateTab(dataTab));
  chartTab.addEventListener("click", () => activateTab(chartTab));
  [dataTab, chartTab].forEach((tab) => {
    tab.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const nextTab = tab === dataTab ? chartTab : dataTab;
        activateTab(nextTab);
        nextTab.focus();
      }
    });
  });

  const initialData = readSavedData();
  renderRows(initialData);
  updateSummary(initialData);
  setupChart();
  updateChart(initialData);
})();
