(() => {
  "use strict";

  // DOM References
  const calculatorEl = document.getElementById("calculator");
  const displayCurrentEl = document.getElementById("displayCurrent");
  const displayExpressionEl = document.getElementById("displayExpression");
  const keypadEl = document.getElementById("keypad");
  const themeToggleBtn = document.getElementById("themeToggle");
  const historyToggleBtn = document.getElementById("historyToggle");
  const closeHistoryBtn = document.getElementById("closeHistoryBtn");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");
  const historyPanelEl = document.getElementById("historyPanel");
  const historyListEl = document.getElementById("historyList");
  const historyEmptyEl = document.getElementById("historyEmpty");

  // Storage Keys
  const STORAGE_THEME_KEY = "lumina_calc_theme";
  const STORAGE_HISTORY_KEY = "lumina_calc_history";

  // Operator Display Symbols
  const OP_SYMBOLS = {
    "+": "+",
    "-": "−",
    "*": "×",
    "/": "÷",
  };

  // Calculator State
  const state = {
    current: "0",
    previous: "",
    operator: "",
    shouldReset: false,
    hasError: false,
    history: [],
  };

  /* -------------------------------------------------------
     Initialization
  ------------------------------------------------------- */
  function init() {
    loadTheme();
    loadHistory();
    renderDisplay();
    renderHistory();
    bindEvents();
  }

  /* -------------------------------------------------------
     Theme Management
  ------------------------------------------------------- */
  function loadTheme() {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    const theme = saved === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(STORAGE_THEME_KEY, next);
  }

  /* -------------------------------------------------------
     History Persistence & Rendering
  ------------------------------------------------------- */
  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      state.history = raw ? JSON.parse(raw) : [];
    } catch {
      state.history = [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(state.history));
    } catch {
      // Ignore storage quota errors
    }
  }

  function addHistoryItem(expression, result) {
    state.history.unshift({ expression, result });
    if (state.history.length > 30) {
      state.history.pop();
    }
    saveHistory();
    renderHistory();
  }

  function clearHistory() {
    state.history = [];
    saveHistory();
    renderHistory();
  }

  function toggleHistory(forceOpen) {
    const isOpen =
      typeof forceOpen === "boolean"
        ? forceOpen
        : !historyPanelEl.classList.contains("open");
    historyPanelEl.classList.toggle("open", isOpen);
    historyPanelEl.setAttribute("aria-hidden", String(!isOpen));
  }

  function renderHistory() {
    historyListEl.innerHTML = "";
    const isEmpty = state.history.length === 0;
    historyEmptyEl.classList.toggle("hidden", !isEmpty);

    state.history.forEach((item) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";

      const expSpan = document.createElement("span");
      expSpan.className = "history-exp";
      expSpan.textContent = item.expression;

      const resSpan = document.createElement("span");
      resSpan.className = "history-res";
      resSpan.textContent = formatDisplayNumber(item.result);

      btn.appendChild(expSpan);
      btn.appendChild(resSpan);

      btn.addEventListener("click", () => {
        state.current = String(item.result);
        state.shouldReset = false;
        state.hasError = false;
        renderDisplay(true);
        toggleHistory(false);
      });

      li.appendChild(btn);
      historyListEl.appendChild(li);
    });
  }

  /* -------------------------------------------------------
     Number Formatting & Floating-Point Precision
  ------------------------------------------------------- */
  function cleanFloat(num) {
    if (!Number.isFinite(num)) return null;
    // Eliminates floating-point artifacts like 0.1 + 0.2 = 0.30000000000000004
    const cleaned = Number(num.toPrecision(12));
    return Object.is(cleaned, -0) ? 0 : cleaned;
  }

  function formatDisplayNumber(value) {
    if (value === "Error") return "Error";
    const str = String(value);

    // Preserve scientific notation for very large/small values
    if (str.includes("e") || str.includes("E")) {
      return str;
    }

    const isNegative = str.startsWith("-");
    const unsigned = isNegative ? str.slice(1) : str;
    const [intPart, decPart] = unsigned.split(".");

    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const prefix = isNegative ? "-" : "";

    if (decPart !== undefined) {
      return `${prefix}${formattedInt}.${decPart}`;
    }
    return `${prefix}${formattedInt}`;
  }

  function updateDynamicFontSize(text) {
    displayCurrentEl.classList.remove("size-md", "size-sm", "size-xs");
    if (text.length > 15) {
      displayCurrentEl.classList.add("size-xs");
    } else if (text.length > 12) {
      displayCurrentEl.classList.add("size-sm");
    } else if (text.length > 9) {
      displayCurrentEl.classList.add("size-md");
    }
  }

  /* -------------------------------------------------------
     Display & Visual Feedback
  ------------------------------------------------------- */
  function renderDisplay(animatePop = false) {
    const formattedCurrent = formatDisplayNumber(state.current);
    displayCurrentEl.textContent = formattedCurrent;
    updateDynamicFontSize(formattedCurrent);

    if (state.previous && state.operator) {
      displayExpressionEl.textContent = `${formatDisplayNumber(state.previous)} ${
        OP_SYMBOLS[state.operator]
      }`;
    } else {
      displayExpressionEl.textContent = "";
    }

    updateActiveOperatorButton();

    if (animatePop) {
      displayCurrentEl.classList.remove("pop");
      void displayCurrentEl.offsetWidth; // Force reflow for restart
      displayCurrentEl.classList.add("pop");
    }
  }

  function updateActiveOperatorButton() {
    const opButtons = keypadEl.querySelectorAll(".btn-op");
    opButtons.forEach((btn) => {
      const isMatch =
        btn.dataset.value === state.operator && state.shouldReset && !state.hasError;
      btn.classList.toggle("is-active", isMatch);
    });
  }

  function triggerError() {
    state.current = "Error";
    state.previous = "";
    state.operator = "";
    state.shouldReset = true;
    state.hasError = true;
    renderDisplay();

    calculatorEl.classList.remove("shake");
    void calculatorEl.offsetWidth;
    calculatorEl.classList.add("shake");
  }

  function createRipple(button, clientX, clientY) {
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;

    const x = clientX !== null ? clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
    const y = clientY !== null ? clientY - rect.top - size / 2 : rect.height / 2 - size / 2;

    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    button.appendChild(ripple);

    ripple.addEventListener("animationend", () => ripple.remove());
  }

  /* -------------------------------------------------------
     Core Calculator Operations
  ------------------------------------------------------- */
  function inputNumber(digit) {
    if (state.hasError || state.shouldReset) {
      state.current = digit;
      state.shouldReset = false;
      state.hasError = false;
    } else {
      if (state.current.replace("-", "").replace(".", "").length >= 15) return;
      state.current = state.current === "0" ? digit : state.current + digit;
    }
    renderDisplay();
  }

  function inputDecimal() {
    if (state.hasError || state.shouldReset) {
      state.current = "0.";
      state.shouldReset = false;
      state.hasError = false;
    } else if (!state.current.includes(".")) {
      state.current += ".";
    }
    renderDisplay();
  }

  function clearAll() {
    state.current = "0";
    state.previous = "";
    state.operator = "";
    state.shouldReset = false;
    state.hasError = false;
    renderDisplay();
  }

  function deleteDigit() {
    if (state.hasError || state.shouldReset) {
      clearAll();
      return;
    }
    if (state.current.length <= 1 || (state.current.length === 2 && state.current.startsWith("-"))) {
      state.current = "0";
    } else {
      state.current = state.current.slice(0, -1);
    }
    renderDisplay();
  }

  function toggleSign() {
    if (state.hasError || state.current === "0") return;
    state.current = state.current.startsWith("-")
      ? state.current.slice(1)
      : `-${state.current}`;
    renderDisplay();
  }

  function applyPercent() {
    if (state.hasError) return;
    const value = parseFloat(state.current);
    const result = cleanFloat(value / 100);
    if (result === null) {
      triggerError();
      return;
    }
    state.current = String(result);
    renderDisplay(true);
  }

  function compute(aStr, operator, bStr) {
    const a = parseFloat(aStr);
    const b = parseFloat(bStr);

    if (Number.isNaN(a) || Number.isNaN(b)) return null;

    let raw;
    switch (operator) {
      case "+":
        raw = a + b;
        break;
      case "-":
        raw = a - b;
        break;
      case "*":
        raw = a * b;
        break;
      case "/":
        if (b === 0) return null;
        raw = a / b;
        break;
      default:
        return null;
    }
    return cleanFloat(raw);
  }

  function chooseOperator(nextOperator) {
    if (state.hasError) return;

    // Allow changing operator before typing the second operand
    if (state.operator && state.shouldReset) {
      state.operator = nextOperator;
      renderDisplay();
      return;
    }

    // Chain intermediate calculation
    if (state.previous && state.operator) {
      const result = compute(state.previous, state.operator, state.current);
      if (result === null) {
        triggerError();
        return;
      }
      state.current = String(result);
    }

    state.previous = state.current;
    state.operator = nextOperator;
    state.shouldReset = true;
    renderDisplay();
  }

  function evaluate() {
    if (state.hasError || !state.operator || !state.previous) return;

    const expression = `${formatDisplayNumber(state.previous)} ${
      OP_SYMBOLS[state.operator]
    } ${formatDisplayNumber(state.current)} =`;

    const result = compute(state.previous, state.operator, state.current);
    if (result === null) {
      triggerError();
      return;
    }

    const resultStr = String(result);
    addHistoryItem(expression, resultStr);

    state.current = resultStr;
    state.previous = "";
    state.operator = "";
    state.shouldReset = true;

    renderDisplay(true);
    displayExpressionEl.textContent = expression;
  }

  /* -------------------------------------------------------
     Event Handling (Mouse + Keyboard)
  ------------------------------------------------------- */
  function handleAction(button) {
    const { action, value } = button.dataset;
    switch (action) {
      case "number":
        inputNumber(value);
        break;
      case "decimal":
        inputDecimal();
        break;
      case "operator":
        chooseOperator(value);
        break;
      case "equals":
        evaluate();
        break;
      case "clear":
        clearAll();
        break;
      case "delete":
        deleteDigit();
        break;
      case "sign":
        toggleSign();
        break;
      case "percent":
        applyPercent();
        break;
      default:
        break;
    }
  }

  function bindEvents() {
    keypadEl.addEventListener("click", (event) => {
      const button = event.target.closest(".btn");
      if (!button) return;
      createRipple(button, event.clientX, event.clientY);
      handleAction(button);
    });

    themeToggleBtn.addEventListener("click", toggleTheme);
    historyToggleBtn.addEventListener("click", () => toggleHistory());
    closeHistoryBtn.addEventListener("click", () => toggleHistory(false));
    clearHistoryBtn.addEventListener("click", clearHistory);

    document.addEventListener("keydown", (event) => {
      let key = event.key;

      if (key === "h" || key === "H") {
        toggleHistory();
        return;
      }

      if (key === "=") key = "Enter";
      if (key === "Delete" || key === "c" || key === "C") key = "Escape";

      const targetBtn = keypadEl.querySelector(`.btn[data-key="${CSS.escape(key)}"]`);
      if (!targetBtn) return;

      event.preventDefault();
      targetBtn.classList.add("is-pressed");
      createRipple(targetBtn, null, null);
      handleAction(targetBtn);

      setTimeout(() => targetBtn.classList.remove("is-pressed"), 140);
    });
  }

  // Boot Calculator
  init();
})();
