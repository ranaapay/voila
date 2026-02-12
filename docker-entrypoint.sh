#!/bin/sh
# Ensure the data directory and SQLite DB are writable by the nextjs user
if [ -d /data ]; then
  chown -R nextjs:nodejs /data
fi

# Run startup migrations (create missing tables, seed metrics) as nextjs user
echo "[entrypoint] Running startup migrations..."
su -s /bin/sh nextjs -c "node migrate.mjs" || echo "[entrypoint] Migration warning (non-fatal)"

# Run the app as nextjs user
exec su -s /bin/sh nextjs -c "HOSTNAME=0.0.0.0 PORT=3000 node server.js"
