#!/bin/sh
set -e

CONFIG_FILE="/var/www/html/config.php"

if [ "$1" = "apache2-foreground" ] || [ ! -f "$CONFIG_FILE" ]; then
    cat > "$CONFIG_FILE" <<EOF
<?php

\$database_location = "${MYSQL_LOCATION:-db}";
\$database_port = "${MYSQL_PORT:-3306}";
\$database_name = "${DATA_NAME:-smalltown}";
\$database_user = "${MYSQL_USERNAME:-root}";
\$database_pass = "${MYSQL_ROOT_PASSWORD:-smalltown}";

\$ajax_server = ${ajax_server:-1};
\$websocket_server = ${websocket_server:-1};
\$websocket_autoload = ${websocket_autoload:-0};
\$local_servers = ${local_servers:-1};
\$publicGames = ${public_games:-1};
\$debug = ${debug:-1};

\$admin_contact = 0;
EOF
    chmod 644 "$CONFIG_FILE"
fi

# Wait for MariaDB to accept connections on first boot
if [ "$1" = "php" ]; then
    until php -r '
        $c = @mysqli_connect(
            getenv("MYSQL_LOCATION") ?: "db",
            getenv("MYSQL_USERNAME") ?: "root",
            getenv("MYSQL_ROOT_PASSWORD") ?: "smalltown",
            getenv("DATA_NAME") ?: "smalltown",
            (int)(getenv("MYSQL_PORT") ?: 3306)
        );
        exit($c ? 0 : 1);
    '; do
        sleep 1
    done
fi

exec "$@"
