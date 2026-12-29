

# Default server configuration
#
server {
        root /home/ubuntu/NickPortalVite;

        # Add index.php to the list if you are using PHP
        index index.html index.htm index.nginx-debian.html;

        server_name docshub.in;
        # Dashboard - Vite on port 5174
         location /Admin/ {
            rewrite ^/Admin/(.*)$ /$1 break;
            proxy_pass http://localhost:5173;
         }

       # Backend API - Node.js on port 5000
        location /Backend/ {
           rewrite ^/Backend/(.*)$ /$1 break;  # Strip /Backend prefix
           proxy_pass http://localhost:5000;
         }

       # Frontend - Vite on port 5173
          location / {
            proxy_pass http://localhost:5175;  # Proxy to port 5173
          }
    listen [::]:443 ssl ipv6only=on; # managed by Certbot
    listen 443 ssl; # managed by Certbot
    ssl_certificate /etc/letsencrypt/live/docshub.in/fullchain.pem; # managed by Certbot
    ssl_certificate_key /etc/letsencrypt/live/docshub.in/privkey.pem; # managed by Certbot
    include /etc/letsencrypt/options-ssl-nginx.conf; # managed by Certbot
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem; # managed by Certbot

}
server {
    if ($host = docshub.in) {
        return 301 https://$host$request_uri;
    } # managed by Certbot


        listen 80 default_server;
        listen [::]:80 default_server;

        server_name docshub.in;
    return 404; # managed by Certbot
}