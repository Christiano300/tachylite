import { defineConfig } from "nitro";

export default defineConfig({
    logLevel: 3,
    minify: true,
    rolldownConfig: {
        optimization: { inlineConst: true },
        output: {
            format: "esm"
        }
    }
})