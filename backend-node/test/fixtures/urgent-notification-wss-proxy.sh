#!/bin/sh
set -eu
proof=/tmp/lca-urgent-notification-wss-20261210
mkdir -p "$proof" "$proof/body" "$proof/proxy" "$proof/fastcgi" "$proof/uwsgi" "$proof/scgi"
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout "$proof/ca.key" -out "$proof/ca.crt" -subj '/CN=LCA Urgent Qualification CA' > "$proof/openssl.log" 2>&1
openssl req -newkey rsa:2048 -nodes -keyout "$proof/server.key" -out "$proof/server.csr" -subj '/CN=localhost' >> "$proof/openssl.log" 2>&1
printf 'subjectAltName=DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\n' > "$proof/server.ext"
openssl x509 -req -in "$proof/server.csr" -CA "$proof/ca.crt" -CAkey "$proof/ca.key" -CAcreateserial -out "$proof/server.crt" -days 2 -extfile "$proof/server.ext" >> "$proof/openssl.log" 2>&1
cat > "$proof/nginx.conf" <<EOF
worker_processes 1;
pid $proof/nginx.pid;
error_log $proof/nginx-error.log info;
events { worker_connections 128; }
http {
  access_log $proof/nginx-access.log;
  client_body_temp_path $proof/body;
  proxy_temp_path $proof/proxy;
  fastcgi_temp_path $proof/fastcgi;
  uwsgi_temp_path $proof/uwsgi;
  scgi_temp_path $proof/scgi;
  server {
    listen 127.0.0.1:39444 ssl;
    server_name localhost;
    ssl_certificate $proof/server.crt;
    ssl_certificate_key $proof/server.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    location /socket.io/ {
      proxy_pass http://127.0.0.1:39101;
      proxy_http_version 1.1;
      proxy_set_header Upgrade \$http_upgrade;
      proxy_set_header Connection "upgrade";
      proxy_set_header Host \$host;
      proxy_set_header X-Forwarded-Proto https;
      proxy_read_timeout 60s;
    }
  }
}
EOF
/usr/sbin/nginx -t -c "$proof/nginx.conf" > "$proof/nginx-test.log" 2>&1
/usr/sbin/nginx -c "$proof/nginx.conf" -g 'daemon off;' > "$proof/nginx.log" 2>&1 & nginx_pid=$!
trap 'kill "$nginx_pid" 2>/dev/null || true; wait "$nginx_pid" 2>/dev/null || true' EXIT INT TERM
export DB_HOST=127.0.0.1 DB_PORT=32768 DB_USER=root DB_NAME=lca_multi_api_20261210
export DB_PASSWORD="$(cat /tmp/lca-finres-qual-root-20261209)"
export JWT_ACCESS_SECRET=qualification-access-secret-0123456789 JWT_REFRESH_SECRET=qualification-refresh-secret-0123456789
export DATABASE_ROOT=/workspace/backend-node/database
export URGENT_NOTIFICATION_WSS_MYSQL_TEST=1 LCA_WSS_URL='wss://localhost:39444/socket.io/?EIO=4&transport=websocket' LCA_WSS_CA_PATH="$proof/ca.crt"
./node_modules/.bin/tsx --test test/urgent-notification-wss-mysql.integration.test.ts > "$proof/wss-notifications.tap" 2>&1
cat "$proof/wss-notifications.tap"
