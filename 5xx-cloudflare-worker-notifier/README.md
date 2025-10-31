# Cloudflare 5xx Error Notifier
---

## Prerequisites

Before deploying, ensure you have:

1. **Cloudflare Account** with an active domain
2. **Slack Workspace** with admin access to create webhooks
3. **Node.js** (v18+) and npm installed (for CLI deployment)
4. **Wrangler CLI** installed: `npm install -g wrangler`

---

## Pre-Deployment Setup

### Step 1: Create Slack Webhook

1. Go to [Slack API](https://api.slack.com/apps)
2. Click **"Create New App"** → **"From scratch"**
3. Name your app (e.g., "5xx Error Monitor") and select your workspace
4. In the left sidebar, click **"Incoming Webhooks"**
5. Toggle **"Activate Incoming Webhooks"** to On
6. Click **"Add New Webhook to Workspace"**
7. Select the channel for notifications (e.g., #alerts or #incidents)
8. Copy the webhook URL (you'll need this later)
   - Format: `https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXX`

### Step 2: Gather Cloudflare IDs

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Select your domain
3. In the **Overview** page (right sidebar), find:
   - **Account ID** (under API section)
   - **Zone ID** (under API section)
4. Save these values for configuration

---

## Deployment Method 1: Web Dashboard

### Step 1: Create the Worker

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Click **"Workers & Pages"** in the left sidebar
3. Click **"Create"** button
4. Select **"Create Worker"**
5. Give it a name: `cloudflare-5xx-notifier`
6. Click **"Deploy"**

### Step 2: Add Worker Code

1. After deployment, click **"Edit Code"**
2. Delete the default code
3. Copy the entire contents of `worker.js` from this repository
4. Paste it into the editor
5. Click **"Save and Deploy"**

### Step 3: Configure Environment Variables

1. Click **"Settings"** tab
2. Scroll to **"Variables"** section
3. Click **"Add variable"** and add:
   - Variable name: `ENVIRONMENT_NAME`
   - Value: `Production`
   - Type: **Text variable**
   
4. Add another variable:
   - Variable name: `ENABLE_NOTIFICATIONS`
   - Value: `true`
   - Type: **Text variable**

5. Click **"Save"**

### Step 4: Add Slack Webhook Secret

1. In the **Settings** tab, scroll to **"Variables"** section
2. Under **"Secrets"**, click **"Add variable"**
3. Variable name: `SLACK_WEBHOOK_URL`
4. Value: Your Slack webhook URL from Step 1
5. Type: **Secret** (this encrypts the value)
6. Click **"Save"**

### Step 5: Configure Routes

1. In the **Settings** tab, scroll to **"Triggers"** section
2. Under **"Routes"**, click **"Add route"**
3. Enter your route pattern:
   - For entire domain: `example.com/*`
   - For subdomain: `api.example.com/*`
   - For multiple subdomains: `*.example.com/*`
4. Select your zone from dropdown
5. Click **"Add route"**
6. Repeat for additional routes if needed

### Step 6: Test the Worker

1. Go to the **"Logs"** tab
2. In a new browser tab, visit your website
3. Trigger a 5xx error (or wait for a natural occurrence)
4. Check the Logs tab for worker execution
5. Verify Slack notification was received

---

## Deployment Method 2: CLI with Wrangler

### Step 1: Install Wrangler

```bash
npm install -g wrangler
```

### Step 2: Authenticate with Cloudflare

```bash
wrangler login
```

This opens a browser window to authorize Wrangler with your Cloudflare account.

### Step 3: Configure wrangler.toml

1. Open `wrangler.toml` in your editor
2. Update the configuration:

```toml
name = "cloudflare-5xx-notifier"
main = "worker.js"
compatibility_date = "2025-10-31"

# Add your Cloudflare IDs
account_id = "YOUR_ACCOUNT_ID_HERE"
zone_id = "YOUR_ZONE_ID_HERE"

[vars]
ENVIRONMENT_NAME = "Production"
ENABLE_NOTIFICATIONS = "true"

# Configure routes for your domain
[[routes]]
pattern = "example.com/*"
zone_id = "YOUR_ZONE_ID_HERE"
```

3. Replace:
   - `YOUR_ACCOUNT_ID_HERE` with your Account ID
   - `YOUR_ZONE_ID_HERE` with your Zone ID (appears twice)
   - `example.com/*` with your actual domain pattern

### Step 4: Set Slack Webhook Secret

```bash
wrangler secret put SLACK_WEBHOOK_URL
```

When prompted, paste your Slack webhook URL and press Enter.

### Step 5: Deploy the Worker

```bash
wrangler deploy
```

### Step 6: Verify Deployment

```bash
# View real-time logs
wrangler tail

# Check worker details
wrangler deployments list
```

---

## Advanced Configuration

### Multiple Environments (Staging + Production)

Update `wrangler.toml`:

```toml
name = "cloudflare-5xx-notifier"
main = "worker.js"
compatibility_date = "2025-10-31"

# Production
[vars]
ENVIRONMENT_NAME = "Production"
ENABLE_NOTIFICATIONS = "true"

# Staging Environment
[env.staging]
name = "cloudflare-5xx-notifier-staging"
vars = { ENVIRONMENT_NAME = "Staging", ENABLE_NOTIFICATIONS = "true" }

[[env.staging.routes]]
pattern = "staging.example.com/*"
zone_id = "YOUR_ZONE_ID_HERE"
```

Deploy to staging:
```bash
wrangler deploy --env staging
wrangler secret put SLACK_WEBHOOK_URL --env staging
```

### Disable Notifications Temporarily

Via CLI:
```bash
wrangler secret put ENABLE_NOTIFICATIONS
# Enter: false
```

Via Dashboard:
1. Go to Settings → Variables
2. Edit `ENABLE_NOTIFICATIONS`
3. Change value to `false`
4. Click Save

### Route Patterns Examples

```toml
# Entire domain
[[routes]]
pattern = "example.com/*"

# Specific subdomain
[[routes]]
pattern = "api.example.com/*"

# All subdomains
[[routes]]
pattern = "*.example.com/*"

# Specific path
[[routes]]
pattern = "example.com/api/*"

# Multiple domains (repeat [[routes]] block)
[[routes]]
pattern = "example.com/*"
zone_id = "zone_id_1"

[[routes]]
pattern = "another-domain.com/*"
zone_id = "zone_id_2"
```

---

## Monitoring & Maintenance

### View Logs

**CLI:**
```bash
# Stream real-time logs
wrangler tail

# Filter by status
wrangler tail --status error

# Filter by IP
wrangler tail --ip-address 1.2.3.4
```

**Dashboard:**
1. Workers & Pages → Your Worker → Logs tab
2. Use the filter options to search logs

### Update the Worker

**CLI:**
```bash
# Make changes to worker.js
# Then deploy
wrangler deploy
```

**Dashboard:**
1. Go to your worker
2. Click **"Edit Code"**
3. Make changes
4. Click **"Save and Deploy"**

### Monitor Performance

Dashboard → Workers & Pages → Your Worker → Metrics

Key metrics to watch:
- **Requests**: Should match your site traffic
- **Errors**: Should be minimal (only during actual 5xx events)
- **CPU Time**: Should be < 10ms per request
- **Success Rate**: Should be > 99%

### Rollback if Needed

**CLI:**
```bash
# List deployments
wrangler deployments list

# Rollback to previous version
wrangler rollback
```

**Dashboard:**
1. Go to Deployments tab
2. Find previous working deployment
3. Click **"Rollback to this deployment"**

---

## Resources

- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [Wrangler CLI Documentation](https://developers.cloudflare.com/workers/wrangler/)
- [Cloudflare Dashboard](https://dash.cloudflare.com/)

---