import { defineConfig } from "nitro";

export default defineConfig({
    logLevel: 3,
    minify: true,
    // shortcut: mathjax-full version.js eval("require")s package.json unless PACKAGE_VERSION is defined; that crashes when bundled into ESM. Prepend the var so the fallback branch is dead. Bump version with rehype-mathjax upgrades.
    buildPlugins: [{
        name: "mathjax-version-fix",
        transform(code: string, id: string) {
            if (id.includes("mathjax-full") && id.endsWith("components/version.js")) {
                return `var PACKAGE_VERSION = "3.2.1";\n` + code;
            }
        }
    }],
    rolldownConfig: {
        optimization: { inlineConst: true },
        output: {
            format: "esm"
        }
    }
})