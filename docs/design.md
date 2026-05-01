# Design Capture Extension -- Architecture

## Overview

Chrome extension (Manifest V3) that extracts design information from any web page and generates a structured `DESIGN.md` file optimized for AI coding agents.

## Architecture

```
+-------------------+     +---------------------+     +---------------------+
|   Popup UI        | --> | Content Script       | --> | Markdown Generator  |
|   (popup/)        |     | (content/extractor)  |     | (lib/markdown-gen)  |
+-------------------+     +---------------------+     +---------------------+
| - Generate button |     | - DOM structure      |     | - Template sections |
| - Preview pane    |     | - Layout detection   |     | - Meta info         |
| - Copy button     |     | - Color extraction   |     | - Layout section    |
| - Download button |     | - Typography scan    |     | - Color palette     |
+-------------------+     | - Spacing patterns   |     | - Typography table  |
                          | - Component ID       |     | - Spacing scale     |
                          +---------------------+     | - Component catalog |
                                                       | - AI instructions   |
                                                       +---------------------+
```

## Data Flow

1. User clicks "Generate DESIGN.md" in the popup.
2. Popup uses `chrome.scripting.executeScript` to inject `content/extractor.js` into the active tab.
3. The extractor runs in the page context, reads computed styles, and returns a structured JSON object.
4. Popup receives the data and passes it to `MarkdownGenerator.generate(data)`.
5. The generator produces a formatted Markdown string.
6. User can preview, copy to clipboard, or download the result.

## Extraction Data Schema

```javascript
{
  meta: {
    title: string,
    url: string,
    capturedAt: string (ISO 8601)
  },
  structure: [{
    tag: string,
    depth: number,
    role: string | null,
    label: string | null,
    id: string | null,
    classes: string[]
  }],
  layout: [{
    tag: string,
    id: string | null,
    classes: string[],
    display: "flex" | "inline-flex" | "grid" | "inline-grid",
    direction: string | null,
    wrap: string | null,
    gap: string | null,
    gridTemplateColumns: string | null,
    gridTemplateRows: string | null,
    childCount: number
  }],
  colors: [{
    hex: string,
    count: number,
    contexts: ("text" | "background" | "border")[]
  }],
  typography: [{
    family: string,
    size: string,
    weight: string,
    lineHeight: string,
    letterSpacing: string,
    count: number,
    elements: string[]
  }],
  spacing: {
    margins: [{ value: string, count: number }],
    paddings: [{ value: string, count: number }]
  },
  components: [{
    type: "header" | "navigation" | "button" | "card" | "form" | "footer" | "modal",
    tag: string,
    id: string | null,
    classes: string[],
    display: string,
    backgroundColor: string | null,
    color: string | null,
    borderRadius: string | null,
    boxShadow: string | null,
    padding: string,
    // Type-specific fields:
    text: string,         // buttons
    count: number,        // button variants
    inputCount: number    // forms
  }]
}
```

## Performance Considerations

- Element sampling is capped at 1500-2000 elements to avoid freezing large pages.
- Layout analysis limited to 50 containers.
- Color/typography results limited to top 20 entries in output.
- All processing is synchronous and single-pass where possible.

## File Structure

```
design-capture-extension/
  manifest.json            -- Extension manifest (V3)
  content/
    extractor.js           -- Content script: design data extraction
  lib/
    markdown-generator.js  -- Markdown generation engine
  popup/
    popup.html             -- Extension popup UI
    popup.css              -- Popup styles
    popup.js               -- Popup logic (buttons, preview, copy, download)
  icons/
    icon16.png             -- 16x16 extension icon
    icon48.png             -- 48x48 extension icon
    icon128.png            -- 128x128 extension icon
  docs/
    design.md              -- This file
```
