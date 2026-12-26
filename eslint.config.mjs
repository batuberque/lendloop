import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const PRIMITIVES =
  "Button|PendingButton|Badge|Input|Textarea|Label|SelectTrigger|SelectContent|SelectItem|DialogContent|DialogTitle|DialogDescription|AlertDialogContent|AlertDialogTitle|AlertDialogDescription|AlertDialogCancel|PopoverContent|Calendar";
/** Classes that change how a primitive looks. Classes that only place it are not in the list. */
const LOOK =
  "(^|[ :!-])(h|min-h|max-h|size|p|px|py|pt|pr|pb|pl|gap|rounded|bg|border|text|font|leading|tracking|ring|shadow|opacity)(-|$| )";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Screens and shared parts use the primitives as they are, see DESIGN.md.
    files: ["app/**/*.tsx", "components/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...["Literal[value", "TemplateElement[value.raw"].map((text) => ({
          selector: `JSXOpeningElement[name.name=/^(${PRIMITIVES})$/] > JSXAttribute[name.name="className"] ${text}=/${LOOK}/]`,
          message:
            "Do not change the size, padding, corner, color or type of a primitive here. Use one of its variants or sizes, or add one in components/ui, see DESIGN.md. Classes for its place, such as w-full, are fine.",
        })),
        {
          selector:
            'JSXOpeningElement[name.name="Link"]:not(:has(JSXAttribute[name.name="transitionTypes"]))',
          message:
            'Add transitionTypes={["nav", "nav-forward"]} or "nav-back", or ["filter"] on the same page, see Motion in DESIGN.md.',
        },
        {
          selector:
            'JSXAttribute[name.name="transitionTypes"] ArrayExpression[elements.length=1] > Literal[value="nav"]',
          message:
            'Add the direction, "nav-forward" or "nav-back", see Motion in DESIGN.md.',
        },
        {
          selector:
            'JSXOpeningElement[name.name="Input"] > JSXAttribute[name.name="type"][value.value=/^(date|datetime-local|month|week|time|color)$/]',
          message:
            "Do not open the popup of the browser. Use DateField for a day, or build the picker from Popover, see DESIGN.md.",
        },
        ...["button", "input", "select", "textarea"].map((tag) => ({
          selector: `JSXOpeningElement[name.name="${tag}"]`,
          message: `Use ${tag[0].toUpperCase()}${tag.slice(1)} from components/ui instead of <${tag}>. It has the focus ring and the touch height.`,
        })),
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "convex/_generated/**",
  ]),
]);

export default eslintConfig;
