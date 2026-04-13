// Corporate Jargon Translator - Content Script

(async function () {
  // Skip extension/browser pages
  if (
    window.location.protocol === "chrome-extension:" ||
    window.location.protocol === "chrome:" ||
    window.location.protocol === "about:"
  ) return;

  // Get settings
  let settings;
  try {
    settings = await chrome.runtime.sendMessage({ type: "getSettings" });
  } catch (e) {
    return;
  }

  if (!settings || !settings.enabled) return;

  const mode = settings.mode || "highlight"; // "highlight" or "replace"

  // Build regex from dictionary keys, sorted longest-first to match phrases before single words
  const phrases = Object.keys(JARGON).sort((a, b) => b.length - a.length);
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");

  let matchCount = 0;

  // Walk text nodes
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) => {
        // Skip scripts, styles, inputs, and already-processed nodes
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;

        const tag = parent.tagName;
        if (
          tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" ||
          tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT" ||
          tag === "CODE" || tag === "PRE" ||
          parent.classList.contains("cjt-highlight") ||
          parent.classList.contains("cjt-replaced") ||
          parent.isContentEditable
        ) {
          return NodeFilter.FILTER_REJECT;
        }

        // Only process nodes that contain jargon
        if (regex.test(node.textContent)) {
          regex.lastIndex = 0; // Reset regex state
          return NodeFilter.FILTER_ACCEPT;
        }

        return NodeFilter.FILTER_REJECT;
      }
    }
  );

  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  // Process each text node
  textNodes.forEach((textNode) => {
    const text = textNode.textContent;
    const parent = textNode.parentElement;
    if (!parent) return;

    const fragment = document.createDocumentFragment();
    let lastIndex = 0;

    regex.lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      const matchedText = match[0];
      const lowerMatch = matchedText.toLowerCase();
      const translation = JARGON[lowerMatch];

      if (!translation) continue;

      matchCount++;

      // Add text before the match
      if (match.index > lastIndex) {
        fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      // Create the highlighted/replaced span
      const span = document.createElement("span");

      if (mode === "replace") {
        span.className = "cjt-replaced";
        span.textContent = translation;
        span.setAttribute("data-cjt-original", matchedText);
      } else {
        span.className = "cjt-highlight";
        span.textContent = matchedText;
        span.setAttribute("data-cjt-translation", `→ ${translation}`);
      }

      fragment.appendChild(span);
      lastIndex = match.index + matchedText.length;
    }

    // Add remaining text
    if (lastIndex < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    // Replace the original text node
    if (lastIndex > 0) {
      parent.replaceChild(fragment, textNode);
    }
  });

  // Report count to background
  try {
    chrome.runtime.sendMessage({ type: "setCount", count: matchCount });
  } catch (e) {}
})();
