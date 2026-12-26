import { defineConfig } from "vite";
import { configFor } from "./tools/plugin";

/** Which quiz: QUIZ=konark. The command `npm run quiz` sets it. */
export default defineConfig(({ mode }) => configFor(process.env.QUIZ || "konark", mode));
