// Empty data/history.json before a demo: npm run reset-history
import { writeFile } from "node:fs/promises";

await writeFile(new URL("../data/history.json", import.meta.url), "[]\n");
console.log("data/history.json reset to []");
