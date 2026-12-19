import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { startMonitoringScheduler } from "./jobs/monitorScheduler.js";

async function startServer(): Promise<void> {
  try {
    await connectDB();

    startMonitoringScheduler();

    app.listen(env.PORT, () => {
      console.log(
        `PulseAPI running at http://localhost:${env.PORT}`
      );
    });
  } catch (error) {
    console.error(
      "Failed to start PulseAPI. Check server configuration."
    );

    console.error(
      "Startup error type:",
      error instanceof Error ? error.name : "UnknownError"
    );

    process.exit(1);
  }
}

void startServer();
