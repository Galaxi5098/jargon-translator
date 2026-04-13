document.addEventListener("DOMContentLoaded", async () => {
  const enabledToggle = document.getElementById("enabledToggle");
  const modeBtns = document.querySelectorAll(".mode-btn");
  const buzzCount = document.getElementById("buzzCount");
  const verdict = document.getElementById("verdict");
  const shareBtn = document.getElementById("shareBtn");
  const toast = document.getElementById("toast");

  // Load settings
  const data = await chrome.storage.local.get(["enabled", "mode"]);
  enabledToggle.checked = data.enabled !== false;

  const currentMode = data.mode || "highlight";
  modeBtns.forEach((btn) => {
    if (btn.dataset.mode === currentMode) btn.classList.add("active");
  });

  // Get current tab's buzz count
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    const result = await chrome.runtime.sendMessage({ type: "getCount", tabId: tab.id });
    const count = result?.count || 0;
    buzzCount.textContent = count;

    // Verdict
    const verdicts = [
      { max: 0, text: "Clean. Suspiciously clean.", color: "#22bb66", bg: "rgba(34,187,102,0.1)" },
      { max: 5, text: "Mostly human.", color: "#22bb66", bg: "rgba(34,187,102,0.1)" },
      { max: 15, text: "Light corporate seasoning.", color: "#ffb800", bg: "rgba(255,184,0,0.1)" },
      { max: 30, text: "Buzzword bingo material.", color: "#ff8c00", bg: "rgba(255,140,0,0.1)" },
      { max: 50, text: "Middle management detected.", color: "#ff6b00", bg: "rgba(255,107,0,0.1)" },
      { max: 100, text: "Written by a VP.", color: "#ff4757", bg: "rgba(255,71,87,0.1)" },
      { max: Infinity, text: "This page is a LinkedIn post.", color: "#ff2040", bg: "rgba(255,32,64,0.1)" }
    ];

    const v = verdicts.find((v) => count <= v.max);
    if (v) {
      verdict.textContent = v.text;
      verdict.style.color = v.color;
      verdict.style.background = v.bg;
    }
  }

  // Toggle enabled
  enabledToggle.addEventListener("change", () => {
    chrome.storage.local.set({ enabled: enabledToggle.checked });
  });

  // Mode buttons
  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      chrome.storage.local.set({ mode: btn.dataset.mode });
    });
  });

  // Share
  shareBtn.addEventListener("click", async () => {
    const count = buzzCount.textContent;
    const v = verdict.textContent;
    const text = `This page has ${count} corporate buzzwords. Verdict: "${v}"\n\n— Corporate Jargon Translator for Chrome`;

    await navigator.clipboard.writeText(text);
    showToast("Copied! Share your shame.");
  });

  function showToast(msg) {
    toast.textContent = msg;
    toast.className = "toast visible";
    setTimeout(() => toast.classList.remove("visible"), 1500);
  }
});
