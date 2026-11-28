// Hostel Budget Manager - script.js

const CATEGORIES = [
  { name: "Food", color: "#ff8a3d" },
  { name: "Travel", color: "#3b6cf6" },
  { name: "Study", color: "#8b5cf6" },
  { name: "Fun", color: "#ef4565" },
  { name: "Bills", color: "#22b573" },
  { name: "Other", color: "#f5b82e" }
];

const STORAGE_KEY = "hostelBudgetData";

let state = { budget: 0, expenses: [] };
let selectedCategory = "";
let activeFilter = "All";

// ---------- Helpers ----------
const $ = (id) => document.getElementById(id);

function money(n) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function colorOf(cat) {
  const c = CATEGORIES.find((x) => x.name === cat);
  return c ? c.color : "#999";
}

function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}

function myShare(e) {
  return e.split === "Just me" ? e.amount : e.amount / e.people;
}

function isThisMonth(dateStr) {
  const now = new Date();
  const d = new Date(dateStr + "T00:00:00");
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error("Could not save", err);
  }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      state.budget = Number(data.budget) || 0;
      state.expenses = Array.isArray(data.expenses) ? data.expenses : [];
    }
  } catch (err) {
    console.error("Could not load", err);
  }
}

// ---------- Chips ----------
function renderCategoryChips() {
  const box = $("categoryChips");
  box.innerHTML = "";
  CATEGORIES.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (selectedCategory === c.name ? " selected" : "");
    btn.textContent = c.name;
    if (selectedCategory === c.name) {
      btn.style.background = c.color;
      btn.style.borderColor = c.color;
    }
    btn.addEventListener("click", () => {
      selectedCategory = c.name;
      renderCategoryChips();
    });
    box.appendChild(btn);
  });
}

function renderFilterChips() {
  const box = $("filterChips");
  box.innerHTML = "";
  ["All"].concat(CATEGORIES.map((c) => c.name)).forEach((name) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (activeFilter === name ? " selected" : "");
    btn.textContent = name;
    if (activeFilter === name) {
      const color = name === "All" ? "#232a3b" : colorOf(name);
      btn.style.background = color;
      btn.style.borderColor = color;
    }
    btn.addEventListener("click", () => {
      activeFilter = name;
      renderFilterChips();
      renderList();
    });
    box.appendChild(btn);
  });
}

// ---------- Summary ----------
function renderSummary() {
  const monthExpenses = state.expenses.filter((e) => isThisMonth(e.date));
  const spent = monthExpenses.reduce((sum, e) => sum + myShare(e), 0);
  const left = state.budget - spent;

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const daysLeft = daysInMonth - dayOfMonth + 1;

  $("budgetText").textContent = money(state.budget);
  $("spentText").textContent = money(spent);
  $("leftText").textContent = money(left);
  $("dailyLimitText").textContent = money(left > 0 ? left / daysLeft : 0);

  const pct = state.budget > 0 ? (spent / state.budget) * 100 : 0;
  const fill = $("barFill");
  fill.style.width = Math.min(pct, 100) + "%";

  const msg = $("message");
  msg.className = "";
  if (state.budget <= 0) {
    msg.textContent = "Save a budget to get started.";
    fill.style.background = "var(--green)";
  } else if (pct >= 100) {
    msg.textContent = "You are over budget by " + money(spent - state.budget) + "!";
    msg.className = "over";
    fill.style.background = "var(--red)";
  } else if (pct >= 70) {
    msg.textContent = "Careful, you have used " + Math.round(pct) + "% of your budget.";
    msg.className = "warn";
    fill.style.background = "var(--yellow)";
  } else {
    msg.textContent = "You are doing great. " + Math.round(pct) + "% of the budget used.";
    msg.className = "ok";
    fill.style.background = "var(--green)";
  }

  $("dailyAvgText").textContent =
    monthExpenses.length > 0
      ? "Your average spending so far: " + money(spent / dayOfMonth) + " per day."
      : "";
}

// ---------- Balances ----------
function renderBalances() {
  let owedToMe = 0;
  let iOwe = 0;
  state.expenses.forEach((e) => {
    if (e.split === "Just me" || e.settled) return;
    const share = myShare(e);
    if (e.paidBy === "me") owedToMe += e.amount - share;
    else iOwe += share;
  });
  $("owedToMe").textContent = money(owedToMe);
  $("iOwe").textContent = money(iOwe);
}

// ---------- Category totals ----------
function renderCategories() {
  const box = $("categoryList");
  box.innerHTML = "";
  const monthExpenses = state.expenses.filter((e) => isThisMonth(e.date));
  const totals = {};
  monthExpenses.forEach((e) => {
    totals[e.category] = (totals[e.category] || 0) + myShare(e);
  });
  const grand = Object.values(totals).reduce((a, b) => a + b, 0);

  if (grand === 0) {
    const p = document.createElement("p");
    p.className = "small";
    p.textContent = "No spending yet this month.";
    box.appendChild(p);
    return;
  }

  CATEGORIES.forEach((c) => {
    const amt = totals[c.name] || 0;
    if (amt === 0) return;
    const row = document.createElement("div");
    row.className = "cat-row";

    const top = document.createElement("div");
    top.className = "cat-top";
    const name = document.createElement("span");
    name.textContent = c.name;
    const val = document.createElement("span");
    val.textContent = money(amt);
    top.appendChild(name);
    top.appendChild(val);

    const bar = document.createElement("div");
    bar.className = "cat-bar";
    const fill = document.createElement("div");
    fill.className = "cat-fill";
    fill.style.background = c.color;
    fill.style.width = (amt / grand) * 100 + "%";
    bar.appendChild(fill);

    row.appendChild(top);
    row.appendChild(bar);
    box.appendChild(row);
  });
}

// ---------- Expense list ----------
function renderList() {
  const list = $("expenseList");
  list.innerHTML = "";

  const items = state.expenses
    .filter((e) => activeFilter === "All" || e.category === activeFilter)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));

  if (items.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No expenses to show.";
    list.appendChild(li);
    return;
  }

  items.forEach((e) => {
    const li = document.createElement("li");
    li.style.borderLeftColor = colorOf(e.category);
    if (e.settled) li.classList.add("settled");

    const info = document.createElement("div");
    info.className = "item-info";
    const title = document.createElement("strong");
    title.textContent = e.title;
    const small = document.createElement("small");
    let detail = e.category + " • " + e.date;
    if (e.split !== "Just me") {
      detail +=
        " • " + e.split + " (" + e.people + " people) • " +
        (e.paidBy === "me" ? "You paid" : "Someone else paid");
      if (e.settled) detail += " • Settled";
    }
    small.textContent = detail;
    info.appendChild(title);
    info.appendChild(small);

    const right = document.createElement("div");
    right.className = "item-right";
    const amount = document.createElement("div");
    amount.className = "item-amount";
    amount.textContent = money(e.amount);
    right.appendChild(amount);

    if (e.split !== "Just me") {
      const share = document.createElement("small");
      share.textContent = "Your share: " + money(myShare(e));
      right.appendChild(share);
      right.appendChild(document.createElement("br"));
    }

    if (e.split !== "Just me" && !e.settled) {
      const settleBtn = document.createElement("button");
      settleBtn.className = "mini-btn settle-btn";
      settleBtn.textContent = "Settle";
      settleBtn.addEventListener("click", () => {
        e.settled = true;
        save();
        renderAll();
      });
      right.appendChild(settleBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.className = "mini-btn delete-btn";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      state.expenses = state.expenses.filter((x) => x.id !== e.id);
      save();
      renderAll();
    });
    right.appendChild(delBtn);

    li.appendChild(info);
    li.appendChild(right);
    list.appendChild(li);
  });
}

function renderAll() {
  renderSummary();
  renderBalances();
  renderCategories();
  renderList();
}

// ---------- Split preview ----------
function updateSplitUI() {
  const split = $("splitInput").value;
  const details = $("splitDetails");
  if (split === "Just me") {
    details.classList.add("hidden");
    return;
  }
  details.classList.remove("hidden");

  const amount = parseFloat($("amountInput").value);
  const people = parseInt($("peopleInput").value, 10);
  const preview = $("sharePreview");
  if (amount > 0 && people >= 2) {
    preview.textContent = "Each person pays about " + money(amount / people) + ".";
  } else {
    preview.textContent = "";
  }
}

// ---------- Actions ----------
function saveBudget() {
  const value = parseFloat($("budgetInput").value);
  if (isNaN(value) || value <= 0) {
    $("message").textContent = "Please enter a budget greater than 0.";
    $("message").className = "over";
    return;
  }
  state.budget = value;
  $("budgetInput").value = "";
  save();
  renderAll();
}

function addExpense() {
  const error = $("error");
  error.textContent = "";

  const title = $("titleInput").value.trim();
  const amount = parseFloat($("amountInput").value);
  const date = $("dateInput").value;
  const split = $("splitInput").value;
  let people = 1;
  let paidBy = "me";

  if (!title) return (error.textContent = "Please enter what the expense was for.");
  if (isNaN(amount) || amount <= 0) return (error.textContent = "Please enter a valid amount.");
  if (!selectedCategory) return (error.textContent = "Please pick a category.");
  if (!date) return (error.textContent = "Please choose a date.");

  if (split !== "Just me") {
    people = parseInt($("peopleInput").value, 10);
    if (isNaN(people) || people < 2) return (error.textContent = "Number of people must be at least 2.");
    paidBy = $("paidByInput").value;
  }

  state.expenses.push({
    id: Date.now(),
    title,
    amount,
    category: selectedCategory,
    date,
    split,
    people,
    paidBy,
    settled: false
  });

  // reset form
  $("titleInput").value = "";
  $("amountInput").value = "";
  $("splitInput").value = "Just me";
  $("peopleInput").value = 2;
  $("paidByInput").value = "me";
  $("dateInput").value = todayStr();
  selectedCategory = "";
  renderCategoryChips();
  updateSplitUI();

  save();
  renderAll();
}

function clearAll() {
  if (state.expenses.length === 0) return;
  if (confirm("Delete all expenses? This cannot be undone.")) {
    state.expenses = [];
    save();
    renderAll();
  }
}

// ---------- Init ----------
function init() {
  load();
  $("dateInput").value = todayStr();
  renderCategoryChips();
  renderFilterChips();
  renderAll();
  updateSplitUI();

  $("saveBudgetBtn").addEventListener("click", saveBudget);
  $("budgetInput").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") saveBudget();
  });
  $("addBtn").addEventListener("click", addExpense);
  $("clearBtn").addEventListener("click", clearAll);
  $("splitInput").addEventListener("change", updateSplitUI);
  $("amountInput").addEventListener("input", updateSplitUI);
  $("peopleInput").addEventListener("input", updateSplitUI);
}

init();