import { listen } from "@colyseus/tools";
import app from "./app.config.js";

// development: always port 2567, because the Vite proxy points there
const serving = process.argv.includes("--serve-client");
const port = Number(serving ? process.env.PORT : process.env.SERVER_PORT) || 2567;

listen(app, port);
