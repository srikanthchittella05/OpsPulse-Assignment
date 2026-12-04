// Use polling on macOS, where restricted shells may lack native file watching.
if (process.platform === "darwin") process.env.WATCHPACK_POLLING ??= "1000";

process.argv.splice(2, 0, "dev", "--webpack", "--hostname", "127.0.0.1", "--port", "3055");
await import("next/dist/bin/next");
