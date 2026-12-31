# Temporary public address (Cloudflare Quick Tunnel)

The systemd service `aparna-quick-tunnel` publishes Nginx (`127.0.0.1:8080`) over HTTPS. It starts at boot and restarts if it stops. No inbound port is opened.

**The address changes every time the service starts**, including after a server reboot. Until `.env` has the new address, the page loads, but people are signed out when they reload and attachments do not open. Quick Tunnels also have no uptime guarantee. For a fixed address, use a named Cloudflare Tunnel with your own domain.

## After the address changes

1. See the current address:

   ```bash
   curl -s http://127.0.0.1:20241/quicktunnel
   ```

2. In `backend/.env`, set `PUBLIC_API_URL`, `FRONTEND_URL` and `CORS_ORIGINS` to `https://` plus that hostname, with no path and no slash at the end.

3. In `backend`, recreate only the API:

   ```bash
   sudo docker compose -f docker-compose.prod.yml up -d --no-deps api
   ```

## Take the site offline

```bash
sudo systemctl disable --now aparna-quick-tunnel
```
