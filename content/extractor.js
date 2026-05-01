/**
 * Design Extractor - Content Script
 *
 * Extracts design information from the current web page.
 * Injected on-demand via chrome.scripting.executeScript from the popup.
 *
 * Returns a structured object containing:
 *   - meta: page title, URL, timestamp
 *   - structure: semantic DOM hierarchy
 *   - layout: Flexbox/Grid usage on major containers
 *   - colors: color palette with frequency
 *   - typography: font combinations with frequency
 *   - spacing: common margin/padding values
 *   - components: identified UI components
 */

(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Convert any CSS color value to a hex string.
   * Returns null for transparent / invalid values.
   */
  function colorToHex(raw) {
    if (!raw || raw === "transparent" || raw === "rgba(0, 0, 0, 0)") return null;

    // Already hex
    if (raw.startsWith("#")) {
      const hex = raw.toLowerCase();
      // Normalize shorthand #abc -> #aabbcc
      if (hex.length === 4) {
        return "#" + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
      }
      return hex.slice(0, 7); // drop alpha if #rrggbbaa
    }

    // rgb / rgba
    const match = raw.match(
      /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)/
    );
    if (match) {
      const r = parseInt(match[1], 10);
      const g = parseInt(match[2], 10);
      const b = parseInt(match[3], 10);
      return (
        "#" +
        ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
      );
    }

    return null;
  }

  /**
   * Round a numeric pixel string to the nearest integer.
   */
  function pxRound(value) {
    return Math.round(parseFloat(value));
  }

  /**
   * Return visible elements only (skip hidden, zero-size, etc.).
   */
  function isVisible(el) {
    if (el.offsetWidth === 0 && el.offsetHeight === 0) return false;
    const style = getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  // ---------------------------------------------------------------------------
  // 1. Page Meta
  // ---------------------------------------------------------------------------

  function extractMeta() {
    return {
      title: document.title || "(untitled)",
      url: location.href,
      capturedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // 2. DOM Structure -- semantic hierarchy
  // ---------------------------------------------------------------------------

  const SEMANTIC_TAGS = new Set([
    "header", "nav", "main", "section", "article", "aside", "footer",
    "form", "dialog", "details", "summary", "figure", "figcaption",
  ]);

  function extractStructure() {
    const nodes = [];

    function walk(el, depth) {
      const tag = el.tagName.toLowerCase();
      const isSemantic = SEMANTIC_TAGS.has(tag);
      const role = el.getAttribute("role");
      const landmark = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");

      if (isSemantic || role) {
        nodes.push({
          tag,
          depth,
          role: role || null,
          label: landmark || null,
          id: el.id || null,
          classes: el.className
            ? String(el.className).split(/\s+/).filter(Boolean).slice(0, 5)
            : [],
        });
      }

      for (const child of el.children) {
        walk(child, isSemantic || role ? depth + 1 : depth);
      }
    }

    walk(document.body, 0);
    return nodes;
  }

  // ---------------------------------------------------------------------------
  // 3. Layout Detection
  // ---------------------------------------------------------------------------

  function extractLayout() {
    const layouts = [];
    const processed = new Set();

    // Inspect elements likely to be layout containers
    const candidates = document.querySelectorAll(
      "body, header, nav, main, section, article, aside, footer, div, ul, ol"
    );

    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const style = getComputedStyle(el);
      const display = style.display;

      if (display === "flex" || display === "inline-flex" ||
          display === "grid" || display === "inline-grid") {

        // Avoid duplicates for the same logical container
        const key = el.tagName + (el.id || "") + (el.className || "");
        if (processed.has(key)) continue;
        processed.add(key);

        const info = {
          tag: el.tagName.toLowerCase(),
          id: el.id || null,
          classes: el.className
            ? String(el.className).split(/\s+/).filter(Boolean).slice(0, 5)
            : [],
          display,
          direction: style.flexDirection || null,
          wrap: style.flexWrap || null,
          gap: style.gap !== "normal" ? style.gap : null,
          gridTemplateColumns: style.gridTemplateColumns !== "none" ? style.gridTemplateColumns : null,
          gridTemplateRows: style.gridTemplateRows !== "none" ? style.gridTemplateRows : null,
          childCount: el.children.length,
        };
        layouts.push(info);

        // Cap to avoid huge output
        if (layouts.length >= 50) break;
      }
    }

    return layouts;
  }

  // ---------------------------------------------------------------------------
  // 4. Color Palette
  // ---------------------------------------------------------------------------

  function extractColors() {
    const colorMap = {}; // hex -> { count, contexts: Set }

    function record(hex, context) {
      if (!hex) return;
      if (!colorMap[hex]) {
        colorMap[hex] = { count: 0, contexts: new Set() };
      }
      colorMap[hex].count++;
      colorMap[hex].contexts.add(context);
    }

    const allElements = document.querySelectorAll("*");
    // Sample up to 2000 elements for performance
    const limit = Math.min(allElements.length, 2000);

    for (let i = 0; i < limit; i++) {
      const el = allElements[i];
      if (!isVisible(el)) continue;
      const style = getComputedStyle(el);

      record(colorToHex(style.color), "text");
      record(colorToHex(style.backgroundColor), "background");
      record(colorToHex(style.borderTopColor), "border");
    }

    // Sort by frequency descending
    const sorted = Object.entries(colorMap)
      .map(([hex, data]) => ({
        hex,
        count: data.count,
        contexts: Array.from(data.contexts),
      }))
      .sort((a, b) => b.count - a.count);

    return sorted;
  }

  // ---------------------------------------------------------------------------
  // 5. Typography
  // ---------------------------------------------------------------------------

  function extractTypography() {
    const fontMap = {}; // key -> { count, elements }

    const textElements = document.querySelectorAll(
      "h1, h2, h3, h4, h5, h6, p, span, a, li, td, th, label, button, input, textarea, blockquote, code, pre, figcaption, dt, dd, summary"
    );

    const limit = Math.min(textElements.length, 2000);

    for (let i = 0; i < limit; i++) {
      const el = textElements[i];
      if (!isVisible(el)) continue;
      const style = getComputedStyle(el);

      const family = style.fontFamily.split(",")[0].trim().replace(/['"]/g, "");
      const size = pxRound(style.fontSize) + "px";
      const weight = style.fontWeight;
      const lineHeight = style.lineHeight === "normal"
        ? "normal"
        : pxRound(style.lineHeight) + "px";
      const letterSpacing = style.letterSpacing === "normal"
        ? "normal"
        : style.letterSpacing;

      const key = `${family}|${size}|${weight}|${lineHeight}`;

      if (!fontMap[key]) {
        fontMap[key] = {
          family,
          size,
          weight,
          lineHeight,
          letterSpacing,
          count: 0,
          elements: new Set(),
        };
      }
      fontMap[key].count++;
      fontMap[key].elements.add(el.tagName.toLowerCase());
    }

    const sorted = Object.values(fontMap)
      .map((f) => ({
        family: f.family,
        size: f.size,
        weight: f.weight,
        lineHeight: f.lineHeight,
        letterSpacing: f.letterSpacing,
        count: f.count,
        elements: Array.from(f.elements).slice(0, 10),
      }))
      .sort((a, b) => b.count - a.count);

    return sorted;
  }

  // ---------------------------------------------------------------------------
  // 6. Spacing Patterns
  // ---------------------------------------------------------------------------

  function extractSpacing() {
    const marginMap = {};
    const paddingMap = {};

    const candidates = document.querySelectorAll(
      "header, nav, main, section, article, aside, footer, div, p, h1, h2, h3, h4, h5, h6, ul, ol, li, form, fieldset, figure, blockquote"
    );

    const limit = Math.min(candidates.length, 1500);

    for (let i = 0; i < limit; i++) {
      const el = candidates[i];
      if (!isVisible(el)) continue;
      const style = getComputedStyle(el);

      // Record non-zero margins
      for (const side of ["Top", "Right", "Bottom", "Left"]) {
        const m = pxRound(style["margin" + side]);
        if (m !== 0) {
          const key = m + "px";
          marginMap[key] = (marginMap[key] || 0) + 1;
        }
        const p = pxRound(style["padding" + side]);
        if (p !== 0) {
          const key = p + "px";
          paddingMap[key] = (paddingMap[key] || 0) + 1;
        }
      }
    }

    function topN(map, n) {
      return Object.entries(map)
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, n);
    }

    return {
      margins: topN(marginMap, 15),
      paddings: topN(paddingMap, 15),
    };
  }

  // ---------------------------------------------------------------------------
  // 7. UI Components
  // ---------------------------------------------------------------------------

  function extractComponents() {
    const components = [];

    function describeElement(el) {
      const style = getComputedStyle(el);
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || null,
        classes: el.className
          ? String(el.className).split(/\s+/).filter(Boolean).slice(0, 5)
          : [],
        display: style.display,
        backgroundColor: colorToHex(style.backgroundColor),
        color: colorToHex(style.color),
        borderRadius: style.borderRadius !== "0px" ? style.borderRadius : null,
        boxShadow: style.boxShadow !== "none" ? style.boxShadow : null,
        padding: style.padding,
      };
    }

    // Header
    const headers = document.querySelectorAll("header, [role='banner']");
    for (const el of headers) {
      if (!isVisible(el)) continue;
      components.push({ type: "header", ...describeElement(el) });
    }

    // Navigation
    const navs = document.querySelectorAll("nav, [role='navigation']");
    for (const el of navs) {
      if (!isVisible(el)) continue;
      components.push({ type: "navigation", ...describeElement(el) });
    }

    // Buttons
    const buttons = document.querySelectorAll("button, a.btn, a.button, [role='button'], input[type='submit'], input[type='button']");
    const btnVariants = new Map();
    for (const el of buttons) {
      if (!isVisible(el)) continue;
      const desc = describeElement(el);
      const key = `${desc.backgroundColor}|${desc.color}|${desc.borderRadius}`;
      if (!btnVariants.has(key)) {
        btnVariants.set(key, {
          type: "button",
          ...desc,
          text: el.textContent.trim().slice(0, 50),
          count: 1,
        });
      } else {
        btnVariants.get(key).count++;
      }
    }
    components.push(...btnVariants.values());

    // Cards (heuristic: elements with border-radius + box-shadow or border)
    const potentialCards = document.querySelectorAll("div, article, section, li");
    let cardCount = 0;
    for (const el of potentialCards) {
      if (cardCount >= 10) break;
      if (!isVisible(el)) continue;
      const style = getComputedStyle(el);
      const hasShadow = style.boxShadow !== "none";
      const hasRadius = style.borderRadius !== "0px" && style.borderRadius !== "";
      const hasBorder = style.borderStyle !== "none" && style.borderWidth !== "0px";

      if (hasRadius && (hasShadow || hasBorder)) {
        // Likely a card-like component
        const rect = el.getBoundingClientRect();
        if (rect.width > 100 && rect.height > 60) {
          components.push({ type: "card", ...describeElement(el) });
          cardCount++;
        }
      }
    }

    // Forms
    const forms = document.querySelectorAll("form");
    for (const el of forms) {
      if (!isVisible(el)) continue;
      const inputCount = el.querySelectorAll("input, textarea, select").length;
      components.push({
        type: "form",
        ...describeElement(el),
        inputCount,
      });
    }

    // Footer
    const footers = document.querySelectorAll("footer, [role='contentinfo']");
    for (const el of footers) {
      if (!isVisible(el)) continue;
      components.push({ type: "footer", ...describeElement(el) });
    }

    // Modals / Dialogs
    const modals = document.querySelectorAll("dialog, [role='dialog'], [role='alertdialog']");
    for (const el of modals) {
      components.push({ type: "modal", ...describeElement(el) });
    }

    return components;
  }

  // ---------------------------------------------------------------------------
  // Main extraction entry point
  // ---------------------------------------------------------------------------

  function extractDesignData() {
    return {
      meta: extractMeta(),
      structure: extractStructure(),
      layout: extractLayout(),
      colors: extractColors(),
      typography: extractTypography(),
      spacing: extractSpacing(),
      components: extractComponents(),
    };
  }

  // Return the result so chrome.scripting.executeScript can capture it
  return extractDesignData();
})();
