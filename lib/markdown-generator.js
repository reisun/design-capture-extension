/**
 * Markdown Generator
 *
 * Converts the structured design data from extractor.js into a
 * well-formatted DESIGN.md string suitable for AI coding agents.
 */

const MarkdownGenerator = (() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  function heading(level, text) {
    return "#".repeat(level) + " " + text + "\n\n";
  }

  function tableRow(cells) {
    return "| " + cells.join(" | ") + " |\n";
  }

  function tableSeparator(count) {
    return "| " + Array(count).fill("---").join(" | ") + " |\n";
  }

  function indent(depth) {
    return "  ".repeat(depth);
  }

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });
  }

  // ---------------------------------------------------------------------------
  // Section Generators
  // ---------------------------------------------------------------------------

  function generateMeta(meta) {
    let md = heading(1, "DESIGN.md -- " + meta.title);
    md += `> **URL:** ${meta.url}  \n`;
    md += `> **Captured:** ${formatDate(meta.capturedAt)}  \n`;
    md += `> **Generator:** Design Capture Extension v0.1.0  \n\n`;
    md += "---\n\n";
    return md;
  }

  function generateStructure(structure) {
    if (!structure || structure.length === 0) {
      return heading(2, "Layout Structure") + "_No semantic HTML landmarks detected._\n\n";
    }

    let md = heading(2, "Layout Structure");
    md += "Semantic HTML hierarchy of the page:\n\n";
    md += "```\n";
    for (const node of structure) {
      const label = node.label ? ` [${node.label}]` : "";
      const role = node.role ? ` (role="${node.role}")` : "";
      const id = node.id ? `#${node.id}` : "";
      const cls = node.classes.length > 0 ? `.${node.classes.join(".")}` : "";
      md += indent(node.depth) + `<${node.tag}${id}${cls}>${role}${label}\n`;
    }
    md += "```\n\n";
    return md;
  }

  function generateLayout(layouts) {
    if (!layouts || layouts.length === 0) {
      return heading(2, "Layout Patterns") + "_No Flexbox or Grid layouts detected._\n\n";
    }

    let md = heading(2, "Layout Patterns");
    md += "Major Flexbox and Grid containers found on the page:\n\n";
    md += tableRow(["Element", "Display", "Direction/Template", "Gap", "Children"]);
    md += tableSeparator(5);

    for (const l of layouts.slice(0, 30)) {
      const element = `\`<${l.tag}>\`` +
        (l.id ? ` #${l.id}` : "") +
        (l.classes.length ? ` .${l.classes[0]}` : "");

      let dirOrTemplate = "";
      if (l.display.includes("flex")) {
        dirOrTemplate = l.direction || "row";
        if (l.wrap && l.wrap !== "nowrap") dirOrTemplate += " (wrap)";
      } else if (l.display.includes("grid")) {
        dirOrTemplate = l.gridTemplateColumns || "-";
      }

      md += tableRow([
        element,
        l.display,
        dirOrTemplate || "-",
        l.gap || "-",
        String(l.childCount),
      ]);
    }

    md += "\n";
    return md;
  }

  function generateColors(colors) {
    if (!colors || colors.length === 0) {
      return heading(2, "Color Palette") + "_No colors detected._\n\n";
    }

    let md = heading(2, "Color Palette");
    md += "Colors extracted from the page, sorted by usage frequency:\n\n";
    md += tableRow(["Color", "Hex", "Usage", "Frequency"]);
    md += tableSeparator(4);

    // Show top 20 colors
    for (const c of colors.slice(0, 20)) {
      md += tableRow([
        `![${c.hex}](https://via.placeholder.com/16/${c.hex.slice(1)}/${c.hex.slice(1)}.png)`,
        "`" + c.hex + "`",
        c.contexts.join(", "),
        String(c.count),
      ]);
    }

    md += "\n";

    // CSS custom properties summary
    md += heading(3, "Suggested CSS Variables");
    md += "```css\n:root {\n";
    const topColors = colors.slice(0, 10);
    for (let i = 0; i < topColors.length; i++) {
      const c = topColors[i];
      const context = c.contexts[0] || "color";
      const suffix = i === 0 ? "" : `-${i + 1}`;
      md += `  --${context}${suffix}: ${c.hex};\n`;
    }
    md += "}\n```\n\n";

    return md;
  }

  function generateTypography(typography) {
    if (!typography || typography.length === 0) {
      return heading(2, "Typography") + "_No typography information detected._\n\n";
    }

    let md = heading(2, "Typography");

    // Extract unique font families
    const families = [...new Set(typography.map((t) => t.family))];
    md += "**Font families:** " + families.map((f) => "`" + f + "`").join(", ") + "\n\n";

    md += tableRow(["Font", "Size", "Weight", "Line Height", "Used In", "Count"]);
    md += tableSeparator(6);

    for (const t of typography.slice(0, 20)) {
      md += tableRow([
        "`" + t.family + "`",
        t.size,
        t.weight,
        t.lineHeight,
        t.elements.slice(0, 5).map((e) => "`<" + e + ">`").join(" "),
        String(t.count),
      ]);
    }

    md += "\n";

    // Type scale summary
    md += heading(3, "Type Scale");
    const sizes = [...new Set(typography.map((t) => parseInt(t.size, 10)))].sort((a, b) => b - a);
    md += "```\n";
    for (const size of sizes.slice(0, 10)) {
      const bar = "=".repeat(Math.max(1, Math.round(size / 4)));
      md += `${String(size).padStart(3)}px ${bar}\n`;
    }
    md += "```\n\n";

    return md;
  }

  function generateSpacing(spacing) {
    if (!spacing) {
      return heading(2, "Spacing System") + "_No spacing data detected._\n\n";
    }

    let md = heading(2, "Spacing System");

    if (spacing.margins.length > 0) {
      md += heading(3, "Common Margins");
      md += tableRow(["Value", "Frequency"]);
      md += tableSeparator(2);
      for (const s of spacing.margins) {
        md += tableRow(["`" + s.value + "`", String(s.count)]);
      }
      md += "\n";
    }

    if (spacing.paddings.length > 0) {
      md += heading(3, "Common Paddings");
      md += tableRow(["Value", "Frequency"]);
      md += tableSeparator(2);
      for (const s of spacing.paddings) {
        md += tableRow(["`" + s.value + "`", String(s.count)]);
      }
      md += "\n";
    }

    // Derive spacing scale
    const allValues = [
      ...spacing.margins.map((s) => parseInt(s.value, 10)),
      ...spacing.paddings.map((s) => parseInt(s.value, 10)),
    ].filter((v) => v > 0);
    const unique = [...new Set(allValues)].sort((a, b) => a - b);

    if (unique.length > 0) {
      md += heading(3, "Derived Spacing Scale");
      md += "```\n";
      md += unique.slice(0, 12).map((v) => `${v}px`).join("  ");
      md += "\n```\n\n";
    }

    return md;
  }

  function generateComponents(components) {
    if (!components || components.length === 0) {
      return heading(2, "UI Components") + "_No UI components detected._\n\n";
    }

    let md = heading(2, "UI Components");
    md += "Identified components on the page:\n\n";

    // Group by type
    const grouped = {};
    for (const c of components) {
      if (!grouped[c.type]) grouped[c.type] = [];
      grouped[c.type].push(c);
    }

    for (const [type, items] of Object.entries(grouped)) {
      md += heading(3, type.charAt(0).toUpperCase() + type.slice(1));

      for (const item of items) {
        const selector =
          `\`<${item.tag}>\`` +
          (item.id ? ` \`#${item.id}\`` : "") +
          (item.classes && item.classes.length
            ? " `." + item.classes.join(".") + "`"
            : "");

        md += `- ${selector}\n`;

        if (item.backgroundColor) {
          md += `  - Background: \`${item.backgroundColor}\`\n`;
        }
        if (item.color) {
          md += `  - Text color: \`${item.color}\`\n`;
        }
        if (item.borderRadius) {
          md += `  - Border radius: \`${item.borderRadius}\`\n`;
        }
        if (item.boxShadow) {
          md += `  - Box shadow: \`${item.boxShadow}\`\n`;
        }
        if (item.padding) {
          md += `  - Padding: \`${item.padding}\`\n`;
        }
        if (item.text) {
          md += `  - Example text: "${item.text}"\n`;
        }
        if (item.count && item.count > 1) {
          md += `  - Instances: ${item.count}\n`;
        }
        if (item.inputCount !== undefined) {
          md += `  - Input fields: ${item.inputCount}\n`;
        }
      }
      md += "\n";
    }

    return md;
  }

  function generateAIInstructions(data) {
    let md = heading(2, "AI Reproduction Notes");

    md += "When recreating this design, prioritize:\n\n";
    md += "1. **Layout structure** -- Use the semantic HTML hierarchy and Flexbox/Grid patterns above.\n";
    md += "2. **Color palette** -- Apply the CSS variables from the Color Palette section.\n";
    md += "3. **Typography** -- Match the font families, sizes, and weights listed.\n";
    md += "4. **Spacing** -- Use the derived spacing scale for consistent margins/padding.\n";
    md += "5. **Components** -- Recreate each component type with the listed visual properties.\n\n";

    // Provide quick-start CSS
    const topFonts = data.typography ? [...new Set(data.typography.map((t) => t.family))].slice(0, 3) : [];
    if (topFonts.length > 0) {
      md += "### Quick-start CSS\n\n";
      md += "```css\nbody {\n";
      md += `  font-family: "${topFonts[0]}", sans-serif;\n`;
      if (data.typography[0]) {
        md += `  font-size: ${data.typography[0].size};\n`;
        md += `  line-height: ${data.typography[0].lineHeight};\n`;
      }
      if (data.colors && data.colors.length > 0) {
        const textColor = data.colors.find((c) => c.contexts.includes("text"));
        const bgColor = data.colors.find((c) => c.contexts.includes("background"));
        if (textColor) md += `  color: ${textColor.hex};\n`;
        if (bgColor) md += `  background-color: ${bgColor.hex};\n`;
      }
      md += "}\n```\n\n";
    }

    return md;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Generate a complete DESIGN.md string from extracted design data.
   * @param {Object} data -- Output of extractDesignData()
   * @returns {string} Markdown content
   */
  function generate(data) {
    let md = "";
    md += generateMeta(data.meta);
    md += generateStructure(data.structure);
    md += generateLayout(data.layout);
    md += generateColors(data.colors);
    md += generateTypography(data.typography);
    md += generateSpacing(data.spacing);
    md += generateComponents(data.components);
    md += generateAIInstructions(data);
    return md;
  }

  return { generate };
})();
