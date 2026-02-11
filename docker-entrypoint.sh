#!/bin/sh
# Ensure the data directory and SQLite DB are writable by the nextjs user
if [ -d /data ]; then
  chown -R nextjs:nodejs /data
fi

# Run the app as nextjs user
exec su -s /bin/sh nextjs -c "node server.js"
