export type TrackId = 'cloud' | 'onprem' | 'hybrid';

export interface CodeBlock {
  label: string;
  language: string;
  code: string;
  note?: string;
}

export interface Callout {
  kind: 'tip' | 'warning' | 'security' | 'troubleshoot';
  title: string;
  body: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  detail?: string;
}

export interface WorkflowNodePreview {
  id: string;
  kind: 'trigger' | 'action' | 'logic' | 'output';
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  sampleConfig: string;
  outputPreview: string;
}

export interface GuideStep {
  id: string;
  title: string;
  shortTitle: string;
  summary: string;
  duration: string;
  phase: string;
  docUrl: string;
  docLabel: string;
  checklist: ChecklistItem[];
  codeBlocks?: CodeBlock[];
  callouts?: Callout[];
  showWorkflowBuilder?: boolean;
  showComparisonTip?: boolean;
  showFinishChecklist?: boolean;
}

export interface LearningTrack {
  id: TrackId;
  name: string;
  tagline: string;
  bestFor: string;
  estimatedTime: string;
  difficulty: 'Beginner' | 'Intermediate';
  icon: 'cloud' | 'server' | 'layers';
  badge: string;
  highlights: string[];
  steps: GuideStep[];
}

export const COMPARISON_ROWS: {
  feature: string;
  cloud: string;
  onprem: string;
  hybrid: string;
}[] = [
  {
    feature: 'Infrastructure needed',
    cloud: 'None — hosted at shuffler.io',
    onprem: 'Linux host with Docker & Compose (4 vCPU, 4–8 GB RAM)',
    hybrid: 'Cloud UI + lightweight local Docker host for Orborus',
  },
  {
    feature: 'Setup time to first workflow',
    cloud: '~10 minutes',
    onprem: '~25–35 minutes',
    hybrid: '~20 minutes',
  },
  {
    feature: 'Data & execution residency',
    cloud: 'Runs in Shuffle Cloud',
    onprem: '100% inside your network',
    hybrid: 'UI in Cloud, actions execute locally',
  },
  {
    feature: 'Access internal / private APIs',
    cloud: 'Requires public endpoint or VPN',
    onprem: 'Direct LAN / internal access',
    hybrid: 'Direct LAN / internal access',
  },
  {
    feature: 'Scheduling',
    cloud: 'Google Cloud Scheduler',
    onprem: 'Built-in backend scheduler (down to 1s)',
    hybrid: 'Cloud-managed trigger, local execution',
  },
  {
    feature: 'Maintenance & upgrades',
    cloud: 'Managed automatically by Shuffle',
    onprem: 'You update containers & OpenSearch',
    hybrid: 'Cloud managed; you update local workers',
  },
];

export const SAMPLE_WORKFLOW_NODES: WorkflowNodePreview[] = [
  {
    id: 'trigger',
    kind: 'trigger',
    title: 'Webhook_Alerts',
    subtitle: 'Trigger · HTTP POST',
    badge: 'STEP 1 · START',
    description:
      'Every Shuffle workflow starts with a trigger. A Webhook gives you a unique URL that external tools (SIEMs, EDRs, forms, or curl) can POST JSON alerts into.',
    sampleConfig: `Trigger Type: Webhook
Method: POST
Path: /api/v1/webhooks/webhook_<your-id>
Auth: Optional custom HTTP header
Wait for response: Off (enable for sync API replies)`,
    outputPreview: `{
  "alert_id": "ALT-4821",
  "severity": "high",
  "source_ip": "198.51.100.42",
  "message": "Multiple failed SSH logins"
}`,
  },
  {
    id: 'transform',
    kind: 'logic',
    title: 'Shuffle_Tools',
    subtitle: 'Action · Parse / Filter',
    badge: 'STEP 2 · TRANSFORM',
    description:
      'Use Shuffle Tools (built-in utilities) or a Condition branch to inspect fields from the trigger using $exec references before calling external APIs.',
    sampleConfig: `App: Shuffle Tools
Action: Repeat back to me / Parse JSON
Input value: $exec.source_ip
Condition example: $exec.severity == "high"`,
    outputPreview: `{
  "success": true,
  "message": "198.51.100.42"
}`,
  },
  {
    id: 'app',
    kind: 'action',
    title: 'HTTP_or_Security_App',
    subtitle: 'Action · Authenticated API',
    badge: 'STEP 3 · ENRICH / ACT',
    description:
      'Connect an app (like VirusTotal, Slack, TheHive, Jira, or generic HTTP). Store API keys in App Authentication so secrets are encrypted and never hardcoded.',
    sampleConfig: `App: HTTP (or VirusTotal / Slack)
Auth: Saved credential (API Key / Bearer)
URL: https://httpbin.org/post
Body: {
  "ip": "$Webhook_Alerts.source_ip",
  "severity": "$Webhook_Alerts.severity"
}`,
    outputPreview: `{
  "status": 200,
  "success": true,
  "body": { "json": { "ip": "198.51.100.42", "severity": "high" } }
}`,
  },
  {
    id: 'result',
    kind: 'output',
    title: 'Execution_Results',
    subtitle: 'Verify · Logs & Traces',
    badge: 'STEP 4 · VERIFY',
    description:
      'Click Run (or send a curl POST to your webhook URL) and open the execution log. Inspect each node’s status, duration, input arguments, and JSON output.',
    sampleConfig: `Execution Status: FINISHED
Nodes Executed: 3 / 3
Trigger Source: Webhook_Alerts
Duration: ~1.4s`,
    outputPreview: `Tip: Once your workflow runs once, open ShuffleGrid's
Executions or Overview tab to track success rate,
failures, and app-run estimates automatically.`,
  },
];

const SHARED_WORKFLOW_STEPS = {
  createCloud: {
    id: 'create-workflow',
    title: 'Create your first blank workflow',
    shortTitle: 'Create workflow',
    summary:
      'A workflow is a visual canvas that chains triggers, logic, and app actions into a repeatable automation.',
    duration: '2 min',
    phase: 'Build',
    docUrl: 'https://shuffler.io/docs/workflows',
    docLabel: 'Workflows docs',
    checklist: [
      {
        id: 'open-workflows',
        label: 'Open Workflows from the left navigation bar (Automate → Workflows)',
      },
      {
        id: 'click-new',
        label: 'Click + Create Workflow and choose “Create from scratch”',
      },
      {
        id: 'name-workflow',
        label: 'Give it a clear name, e.g. My First Alert Workflow, and add a short description',
      },
      {
        id: 'save-canvas',
        label: 'Save once to confirm the empty canvas loads cleanly',
      },
    ],
    callouts: [
      {
        kind: 'tip',
        title: 'Naming habit that scales',
        body: 'Prefix workflows by purpose—like [Triage], [Enrich], or [Notify]—so your team can scan them quickly later in both Shuffle and ShuffleGrid.',
      },
    ],
  } satisfies GuideStep,

  buildAndWireNodes: {
    id: 'add-trigger-and-app',
    title: 'Add a Trigger, connect an App, and authenticate',
    shortTitle: 'Trigger & App',
    summary:
      'Wire a Webhook trigger into an action node, configure credentials safely using App Authentication, and pass live payload fields downstream.',
    duration: '4 min',
    phase: 'Build',
    docUrl: 'https://shuffler.io/docs/triggers',
    docLabel: 'Triggers docs',
    showWorkflowBuilder: true,
    checklist: [
      {
        id: 'drag-trigger',
        label: 'Open Triggers and drag a Webhook node onto the canvas',
        detail: 'Rename it Webhook_Alerts and copy the generated Webhook URL.',
      },
      {
        id: 'drag-app',
        label: 'Add an App node (start with HTTP or Shuffle Tools if you want zero external keys)',
        detail: 'Arguments marked with an orange dot are required.',
      },
      {
        id: 'draw-edge',
        label: 'Connect a line from Webhook_Alerts to your App node',
        detail: 'The line controls execution order and unlocks downstream data references.',
      },
      {
        id: 'configure-auth',
        label: 'If using a third-party app (Slack, VirusTotal, Jira), save credentials under Authentication',
        detail: 'Shuffle encrypts stored credentials so you never paste secrets into JSON payloads.',
      },
      {
        id: 'map-exec-var',
        label: 'Pass a dynamic field from the trigger using $exec or the node picker',
        detail: 'Example: $exec.source_ip or $Webhook_Alerts.alert_id',
      },
    ],
    callouts: [
      {
        kind: 'security',
        title: 'Lock down webhooks before production',
        body: 'In the Webhook settings, add a custom HTTP header check (like X-Shuffle-Token) so only your trusted tools can trigger the workflow.',
      },
    ],
  } satisfies GuideStep,

  testAndVerify: {
    id: 'run-and-verify',
    title: 'Test your workflow & inspect execution logs',
    shortTitle: 'Run & verify',
    summary:
      'Send a real test JSON payload to your Webhook URL, verify every node succeeds, and learn where to inspect runs and monitor health.',
    duration: '3 min',
    phase: 'Verify',
    docUrl: 'https://shuffler.io/docs/workflows',
    docLabel: 'Workflow execution docs',
    showFinishChecklist: true,
    checklist: [
      {
        id: 'save-workflow',
        label: 'Click Save on the workflow canvas',
      },
      {
        id: 'start-webhook',
        label: 'Make sure the Webhook trigger is started/active',
      },
      {
        id: 'send-curl',
        label: 'Run the sample curl command below (or click Run inside Shuffle) with your Webhook URL',
      },
      {
        id: 'inspect-logs',
        label: 'Open Execution Results inside Shuffle and verify each node returned FINISHED',
      },
    ],
    codeBlocks: [
      {
        label: 'Send a test event to your Webhook',
        language: 'bash',
        code: `curl -X POST "https://shuffler.io/api/v1/webhooks/webhook_<YOUR_ID>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "alert_id": "ALT-4821",
    "severity": "high",
    "source_ip": "198.51.100.42",
    "message": "Multiple failed SSH logins"
  }'`,
        note: 'Replace the URL with your exact Webhook URL copied from the trigger node. On-prem users should replace https://shuffler.io with their local Shuffle server URL.',
      },
    ],
    callouts: [
      {
        kind: 'troubleshoot',
        title: 'Webhook didn’t fire?',
        body: 'Check that the workflow was saved after adding the trigger, confirm the webhook trigger is started, and verify Content-Type: application/json is set.',
      },
    ],
  } satisfies GuideStep,
};

export const LEARNING_TRACKS: LearningTrack[] = [
  {
    id: 'cloud',
    name: 'Shuffle Cloud',
    tagline: 'Fastest way to build and test your first automated workflow with zero server setup.',
    bestFor: 'New users, PoCs, teams that want managed hosting & instant start.',
    estimatedTime: '~15 min',
    difficulty: 'Beginner',
    icon: 'cloud',
    badge: 'RECOMMENDED START',
    highlights: [
      'No Docker or server required',
      'Managed OpenSearch & updates',
      'Built-in Cloud Scheduler & Webhooks',
    ],
    steps: [
      {
        id: 'cloud-account',
        title: 'Create your Shuffle Cloud account & organization',
        shortTitle: 'Account & org',
        summary:
          'Sign up at shuffler.io and verify your Organization — the top-level workspace that holds your users, workflows, apps, credentials, and execution history.',
        duration: '2 min',
        phase: 'Setup',
        docUrl: 'https://shuffler.io/docs/organizations',
        docLabel: 'Organizations docs',
        showComparisonTip: true,
        checklist: [
          {
            id: 'signup',
            label: 'Visit https://shuffler.io and register your account',
          },
          {
            id: 'verify-org',
            label: 'Confirm your default Organization name and role under Organization settings',
            detail: 'Organizations isolate workflows, apps, secrets, and sub-orgs cleanly.',
          },
          {
            id: 'invite-optional',
            label: '(Optional) Add teammates or review RBAC roles if working with a team',
          },
        ],
        callouts: [
          {
            kind: 'tip',
            title: 'Multi-tenant ready',
            body: 'If you manage multiple teams or clients, you can create child organizations (sub-orgs) later. ShuffleGrid automatically discovers your accessible org tree.',
          },
        ],
      },
      {
        id: 'cloud-apps',
        title: 'Explore the workspace & activate your first apps',
        shortTitle: 'Activate apps',
        summary:
          'Apps are pre-built API integrations (Slack, VirusTotal, Wazuh, Jira, HTTP, and more). Activate the ones you want available inside your tenant before building.',
        duration: '2 min',
        phase: 'Setup',
        docUrl: 'https://shuffler.io/docs/apps',
        docLabel: 'Apps docs',
        checklist: [
          {
            id: 'open-apps',
            label: 'Go to Apps in Shuffle Cloud',
          },
          {
            id: 'activate-starter',
            label: 'Verify Shuffle Tools and HTTP are available (no API key required to test)',
          },
          {
            id: 'activate-one',
            label: 'Optionally activate one tool you already use (e.g., Slack, Email, VirusTotal, or TheHive)',
          },
        ],
        callouts: [
          {
            kind: 'tip',
            title: 'Missing an integration?',
            body: 'Any REST API can be called using the generic HTTP app, or imported as a custom app from an OpenAPI / Swagger specification.',
          },
        ],
      },
      {
        id: 'cloud-api-key',
        title: 'Generate your API key & connect ShuffleGrid (optional)',
        shortTitle: 'API key',
        summary:
          'Your Shuffle API key enables programmatic API access, CI automation, and live operations dashboards in ShuffleGrid.',
        duration: '2 min',
        phase: 'Connect',
        docUrl: 'https://shuffler.io/docs/API',
        docLabel: 'Shuffle API docs',
        checklist: [
          {
            id: 'open-profile',
            label: 'Open your User Settings / Profile inside Shuffle Cloud',
          },
          {
            id: 'copy-api-key',
            label: 'Generate or copy your API key and keep it in a password manager',
          },
          {
            id: 'test-shufflegrid',
            label: '(Optional) Open Connect Shuffle in ShuffleGrid to view org stats, workflows, and runs',
          },
        ],
        codeBlocks: [
          {
            label: 'Verify your API key works (returns accessible orgs)',
            language: 'bash',
            code: `curl -s https://shuffler.io/api/v1/orgs \\
  -H "Authorization: Bearer <YOUR_SHUFFLE_API_KEY>" | head -c 400`,
            note: 'Never commit your API key to Git. ShuffleGrid keeps it only in your browser tab sessionStorage and forwards requests through the same-origin proxy.',
          },
        ],
        callouts: [
          {
            kind: 'security',
            title: 'Treat API keys like passwords',
            body: 'API keys inherit your user permissions across your organization. Rotate keys immediately if one is ever shared publicly.',
          },
        ],
      },
      SHARED_WORKFLOW_STEPS.createCloud,
      SHARED_WORKFLOW_STEPS.buildAndWireNodes,
      {
        ...SHARED_WORKFLOW_STEPS.testAndVerify,
        codeBlocks: [
          {
            label: 'Send a test event to your Shuffle Cloud Webhook',
            language: 'bash',
            code: `curl -X POST "https://shuffler.io/api/v1/webhooks/webhook_<YOUR_ID>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "alert_id": "ALT-4821",
    "severity": "high",
    "source_ip": "198.51.100.42",
    "message": "Multiple failed SSH logins"
  }'`,
            note: 'Paste your exact Webhook URL copied from the Webhook_Alerts node.',
          },
        ],
      },
    ],
  },
  {
    id: 'onprem',
    name: 'On-Premises (Self-Hosted)',
    tagline: 'Run the complete Shuffle stack on your own server with Docker Compose and OpenSearch.',
    bestFor: 'Full data residency, internal/air-gapped networks, custom scaling.',
    estimatedTime: '~30 min',
    difficulty: 'Intermediate',
    icon: 'server',
    badge: 'FULL CONTROL',
    highlights: [
      '100% self-hosted on your infrastructure',
      'Direct access to internal LAN tools',
      '1-second persistent backend scheduler',
    ],
    steps: [
      {
        id: 'onprem-prereqs',
        title: 'Check server requirements & install Docker',
        shortTitle: 'Requirements',
        summary:
          'A single-node Shuffle instance runs Shuffle Backend, Frontend, OpenSearch, Orborus, and Worker containers via Docker Compose.',
        duration: '3 min',
        phase: 'Prepare',
        docUrl: 'https://shuffler.io/docs/installation',
        docLabel: 'Installation docs',
        showComparisonTip: true,
        checklist: [
          {
            id: 'os-check',
            label: 'Provision a Linux host (Ubuntu 20.04 / 22.04 LTS recommended, or *nix / WSL2)',
          },
          {
            id: 'cpu-ram',
            label: 'Confirm at least 4 vCPU, 4 GB RAM minimum (8 GB strongly recommended)',
          },
          {
            id: 'disk',
            label: 'Confirm 30–50 GB free disk space for OpenSearch indices and container images',
          },
          {
            id: 'docker-v2',
            label: 'Install Docker Engine and Docker Compose v2 (avoid Snap-packaged Docker)',
          },
        ],
        codeBlocks: [
          {
            label: 'Verify Docker & Compose versions',
            language: 'bash',
            code: `docker --version
docker compose version
free -h
df -h /`,
            note: 'Snap Docker can cause volume permission issues with shuffle-database. Prefer the official Docker apt repository.',
          },
        ],
      },
      {
        id: 'onprem-opensearch',
        title: 'Configure host kernel & OpenSearch prerequisites',
        shortTitle: 'OpenSearch prep',
        summary:
          'Shuffle stores workflows, apps, and execution logs in OpenSearch. Apply the required vm.max_map_count, swap, and directory permissions before first boot.',
        duration: '3 min',
        phase: 'Prepare',
        docUrl: 'https://shuffler.io/docs/installation',
        docLabel: 'OpenSearch prep docs',
        checklist: [
          {
            id: 'clone-repo',
            label: 'Clone the official Shuffle repository',
          },
          {
            id: 'db-dir',
            label: 'Create shuffle-database directory and assign UID/GID 1000:1000',
          },
          {
            id: 'swap-off',
            label: 'Disable host swap memory for OpenSearch stability',
          },
          {
            id: 'max-map',
            label: 'Increase vm.max_map_count to 262144 and persist it in /etc/sysctl.conf',
          },
        ],
        codeBlocks: [
          {
            label: 'Clone Shuffle & prepare OpenSearch',
            language: 'bash',
            code: `git clone https://github.com/frikky/Shuffle.git
cd Shuffle

mkdir -p shuffle-database
sudo chown -R 1000:1000 shuffle-database

sudo swapoff -a
sudo sysctl -w vm.max_map_count=262144

# Persist across reboots
echo "vm.max_map_count=262144" | sudo tee -a /etc/sysctl.conf`,
          },
        ],
        callouts: [
          {
            kind: 'warning',
            title: 'Most common install failure',
            body: 'If OpenSearch exits immediately with code 78 or bootstrap checks fail, double-check vm.max_map_count=262144 and chown -R 1000:1000 shuffle-database.',
          },
        ],
      },
      {
        id: 'onprem-env',
        title: 'Review & configure environment variables (.env)',
        shortTitle: 'Configure .env',
        summary:
          'Adjust your .env file so frontend, backend, webhooks, and Orborus workers can communicate reliably over your host IP or domain.',
        duration: '3 min',
        phase: 'Configure',
        docUrl: 'https://shuffler.io/docs/configuration',
        docLabel: 'Configuration docs',
        checklist: [
          {
            id: 'env-hostname',
            label: 'Set OUTER_HOSTNAME / BASE_URL if accessing Shuffle from another machine',
          },
          {
            id: 'env-encryption',
            label: 'Review SHUFFLE_ENCRYPTION_MODIFIER and back it up securely',
            detail: 'Used to encrypt API keys and app credentials stored in OpenSearch.',
          },
          {
            id: 'env-admin',
            label: '(Optional) Pre-set SHUFFLE_DEFAULT_USERNAME and SHUFFLE_DEFAULT_PASSWORD for headless setup',
          },
        ],
        codeBlocks: [
          {
            label: 'Key .env settings to review',
            language: 'env',
            code: `# Set to your server's reachable IP or FQDN
OUTER_HOSTNAME=http://<YOUR_SERVER_IP>:3001
BASE_URL=http://<YOUR_SERVER_IP>:5001

# Strong random value used for encrypting credentials (back this up!)
SHUFFLE_ENCRYPTION_MODIFIER=replace_with_a_strong_random_secret

# Optional: auto-create the first admin account on boot
# SHUFFLE_DEFAULT_USERNAME=admin@example.com
# SHUFFLE_DEFAULT_PASSWORD=ChangeMeToSomethingStrong!`,
            note: 'Default ports: Frontend UI on 3001 (HTTP) / 3443 (HTTPS), Backend REST API on 5001.',
          },
        ],
        callouts: [
          {
            kind: 'security',
            title: 'Save your encryption modifier',
            body: 'Losing SHUFFLE_ENCRYPTION_MODIFIER prevents Shuffle from decrypting saved app credentials and API keys after a database restore.',
          },
        ],
      },
      {
        id: 'onprem-launch',
        title: 'Launch Shuffle with Docker Compose & verify health',
        shortTitle: 'Start containers',
        summary:
          'Bring up the stack in detached mode and confirm backend, frontend, OpenSearch, and Orborus are all running cleanly.',
        duration: '4 min',
        phase: 'Deploy',
        docUrl: 'https://shuffler.io/docs/installation',
        docLabel: 'Docker Compose docs',
        checklist: [
          {
            id: 'compose-up',
            label: 'Run docker compose up -d from the Shuffle repository directory',
          },
          {
            id: 'compose-ps',
            label: 'Wait ~60 seconds, then verify all core containers show Up',
          },
          {
            id: 'check-health',
            label: 'Hit the backend health endpoint on port 5001 to verify readiness',
          },
        ],
        codeBlocks: [
          {
            label: 'Start the stack & inspect status',
            language: 'bash',
            code: `docker compose up -d
docker compose ps

# Check backend readiness
curl -s http://localhost:5001/api/v1/health

# Tail logs if anything restarts
docker compose logs -f --tail=100 shuffle-backend shuffle-orborus`,
          },
        ],
      },
      {
        id: 'onprem-admin',
        title: 'Open the UI, create admin account & org',
        shortTitle: 'Admin setup',
        summary:
          'Access Shuffle in your browser, complete the initial setup wizard, and generate your API key for programmatic integrations.',
        duration: '3 min',
        phase: 'Deploy',
        docUrl: 'https://shuffler.io/docs/organizations',
        docLabel: 'Organizations docs',
        checklist: [
          {
            id: 'open-ui',
            label: 'Navigate to http://<YOUR_SERVER_IP>:3001 in your browser',
          },
          {
            id: 'create-admin',
            label: 'Complete the initial admin user & Organization setup wizard',
          },
          {
            id: 'verify-apps',
            label: 'Confirm public apps load (or import offline app bundles for air-gapped hosts)',
          },
          {
            id: 'grab-key',
            label: 'Copy your API key from User Settings so you can automate or test with curl',
          },
        ],
        callouts: [
          {
            kind: 'tip',
            title: 'Kubernetes / Helm option',
            body: 'Running on Kubernetes instead of Docker Compose? Shuffle also provides an official Helm chart: helm install shuffle oci://ghcr.io/shuffle/charts/shuffle --namespace shuffle --create-namespace.',
          },
        ],
      },
      SHARED_WORKFLOW_STEPS.createCloud,
      SHARED_WORKFLOW_STEPS.buildAndWireNodes,
      {
        ...SHARED_WORKFLOW_STEPS.testAndVerify,
        codeBlocks: [
          {
            label: 'Send a test event to your on-prem Webhook',
            language: 'bash',
            code: `curl -X POST "http://<YOUR_SERVER_IP>:5001/api/v1/webhooks/webhook_<YOUR_ID>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "alert_id": "ALT-4821",
    "severity": "high",
    "source_ip": "198.51.100.42",
    "message": "Multiple failed SSH logins"
  }'`,
            note: 'Or replace with your reverse proxy domain (e.g. https://shuffle.internal.company.com).',
          },
        ],
        callouts: [
          {
            kind: 'troubleshoot',
            title: 'Workflow stuck on “EXECUTING”?',
            body: 'Check docker compose logs shuffle-orborus. Orborus polls shuffle-backend for jobs and launches worker containers—confirm it can reach BASE_URL and Docker socket.',
          },
        ],
      },
    ],
  },
  {
    id: 'hybrid',
    name: 'Hybrid (Cloud + Local Worker)',
    tagline: 'Manage workflows in Shuffle Cloud while executing actions privately inside your own network.',
    bestFor: 'Teams that want zero database maintenance plus secure access to internal firewalls, AD, and SIEMs.',
    estimatedTime: '~20 min',
    difficulty: 'Intermediate',
    icon: 'layers',
    badge: 'BEST OF BOTH',
    highlights: [
      'No OpenSearch to operate or back up',
      'Secrets & workflows stay organized in Cloud UI',
      'Local Orborus reaches private LAN tools safely',
    ],
    steps: [
      {
        id: 'hybrid-cloud',
        title: 'Create your Shuffle Cloud account & organization',
        shortTitle: 'Cloud account',
        summary:
          'Shuffle Cloud acts as your control plane (UI, workflow editor, API, and storage), while local workers handle execution inside your network.',
        duration: '2 min',
        phase: 'Control plane',
        docUrl: 'https://shuffler.io/docs/organizations',
        docLabel: 'Organizations docs',
        showComparisonTip: true,
        checklist: [
          {
            id: 'hybrid-signup',
            label: 'Sign in or register at https://shuffler.io',
          },
          {
            id: 'hybrid-org',
            label: 'Confirm the Organization you want to attach a local worker environment to',
          },
        ],
      },
      {
        id: 'hybrid-env',
        title: 'Create an execution Environment in Shuffle Cloud',
        shortTitle: 'New environment',
        summary:
          'Environments separate where workflows execute (e.g., “Cloud”, “On-Prem HQ”, “AWS-Prod”). Create one for your private network to receive its Orborus registration command.',
        duration: '3 min',
        phase: 'Control plane',
        docUrl: 'https://shuffler.io/docs/configuration',
        docLabel: 'Hybrid configuration docs',
        checklist: [
          {
            id: 'open-envs',
            label: 'Go to Organization Settings → Environments in Shuffle Cloud',
          },
          {
            id: 'create-env',
            label: 'Add a new Environment (e.g. OnPrem-Lab or Corp-LAN)',
          },
          {
            id: 'copy-cmd',
            label: 'Copy the generated Docker / Kubernetes command and environment auth key',
          },
        ],
        callouts: [
          {
            kind: 'security',
            title: 'Outbound-only connectivity',
            body: 'Orborus polls Shuffle Cloud over HTTPS (port 443) outbound. You do NOT need to open inbound firewall ports to your internal network.',
          },
        ],
      },
      {
        id: 'hybrid-orborus',
        title: 'Deploy local Orborus on your internal Docker host',
        shortTitle: 'Run Orborus',
        summary:
          'Run the Orborus container inside your LAN or private VPC so it can poll your new Environment and launch worker containers for internal API calls.',
        duration: '5 min',
        phase: 'Local runtime',
        docUrl: 'https://shuffler.io/docs/configuration',
        docLabel: 'Orborus setup docs',
        checklist: [
          {
            id: 'hybrid-docker',
            label: 'Verify Docker is running on an internal Linux host with outbound HTTPS to shuffler.io',
          },
          {
            id: 'hybrid-run',
            label: 'Run the Environment-specific Orborus command copied from Shuffle Cloud',
          },
          {
            id: 'hybrid-logs',
            label: 'Watch container logs to verify Orborus successfully authenticates and polls',
          },
        ],
        codeBlocks: [
          {
            label: 'Example Orborus verification commands',
            language: 'bash',
            code: `# Paste the exact docker run command provided in Shuffle Cloud Environments.
# Then confirm the container is healthy and polling:
docker ps --filter "name=orborus"
docker logs -f --tail=50 shuffle-orborus`,
            note: 'You can also deploy hybrid workers on Kubernetes using Shuffle’s official Helm chart.',
          },
        ],
      },
      {
        id: 'hybrid-verify-env',
        title: 'Confirm the environment is online',
        shortTitle: 'Verify online',
        summary:
          'Check that your new Environment appears active in Shuffle Cloud (and in ShuffleGrid’s Environments tab once connected).',
        duration: '2 min',
        phase: 'Local runtime',
        docUrl: 'https://shuffler.io/docs/configuration',
        docLabel: 'Environments docs',
        checklist: [
          {
            id: 'env-green',
            label: 'Refresh Organization → Environments in Shuffle Cloud and confirm last check-in timestamp',
          },
          {
            id: 'sg-optional',
            label: '(Optional) Connect ShuffleGrid and open Environments to monitor it alongside workflows',
          },
        ],
      },
      SHARED_WORKFLOW_STEPS.createCloud,
      {
        ...SHARED_WORKFLOW_STEPS.buildAndWireNodes,
        summary:
          'Select your new local Environment on each internal app node so execution routes through your private Orborus worker instead of Shuffle Cloud.',
        checklist: [
          ...SHARED_WORKFLOW_STEPS.buildAndWireNodes.checklist,
          {
            id: 'select-local-env',
            label: 'Set the node’s Environment dropdown to your local OnPrem/Corp-LAN environment',
            detail: 'You can mix Cloud nodes and local nodes inside the exact same workflow!',
          },
        ],
      },
      SHARED_WORKFLOW_STEPS.testAndVerify,
    ],
  },
];

export const OFFICIAL_DOC_LINKS = [
  { label: 'Shuffle Docs Home', href: 'https://shuffler.io/docs', description: 'Complete documentation hub' },
  { label: 'Installation', href: 'https://shuffler.io/docs/installation', description: 'Docker Compose & prerequisites' },
  { label: 'Configuration', href: 'https://shuffler.io/docs/configuration', description: 'Environment variables & Orborus' },
  { label: 'Workflows', href: 'https://shuffler.io/docs/workflows', description: 'Building, debugging & variables' },
  { label: 'Triggers', href: 'https://shuffler.io/docs/triggers', description: 'Webhooks, schedules & streams' },
  { label: 'Apps', href: 'https://shuffler.io/docs/apps', description: 'Integrations & authentication' },
  { label: 'Organizations', href: 'https://shuffler.io/docs/organizations', description: 'Multi-tenancy, users & envs' },
  { label: 'REST API', href: 'https://shuffler.io/docs/API', description: 'Programmatic endpoints & auth' },
  { label: 'Shuffle AI', href: 'https://shuffler.io/docs/AI', description: 'AI agents & workflow generation' },
];
