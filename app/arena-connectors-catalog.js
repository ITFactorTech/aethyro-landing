// Aethyro Verified Connectors — Catalog Registry DRAFT (live_write=false).
// Per-user connectors beyond GitHub/Notion. Mock only: NO live registration,
// accounts, keys, network, public, merge, or deploy. Minimal READ scopes;
// write/spend/public actions declared scope=null + requires_approval and
// governor-queued/denied via Phase A. Scope strings are design-draft names
// to re-verify against each provider at registration time (Terry tap).
(function (root) {
  'use strict';
  var A = (typeof require !== 'undefined') ? require('./arena-connectors.js') : root.ArenaConnectors;
  if (!A) throw new Error('phase_a_required_fail_closed');
  var CHECKER = 'connector.schema.v1';
  function rd(id, scope) { return { action_id: id, class: 'read', scope: scope, input_schema: { type: 'object' }, output_schema: { type: 'object' }, checker_id: CHECKER }; }
  function wr(id, cls) { return { action_id: id, class: cls || 'write', scope: null, requires_approval: true, input_schema: { type: 'object' }, output_schema: { type: 'object' }, checker_id: CHECKER }; }
  // [id, name, category, auth, read_scopes, read_actions[[id,scope]..], gated_actions[[id,class]..], note]
  var DEFS = [
    ['github','GitHub','build','oauth2',['read:user','repo:status','read:org'],[['list_repos','repo:status'],['list_issues','repo:status']],[['create_issue','write'],['publish_release','public']],'carried from Phase B'],
    ['notion','Notion','knowledge','oauth2',['read_content','read_user_info'],[['search_pages','read_content']],[['create_page','write']],'carried from Phase B; user picks pages'],
    ['slack','Slack','work','oauth2',['channels:read','users:read','channels:history'],[['list_channels','channels:read'],['read_history','channels:history']],[['post_message','write']],''],
    ['discord','Discord','work','oauth2',['identify','guilds'],[['list_guilds','guilds'],['whoami','identify']],[['post_message','write']],''],
    ['teams','Microsoft Teams','work','oauth2',['User.Read','Team.ReadBasic.All','ChannelMessage.Read.All'],[['list_teams','Team.ReadBasic.All'],['read_messages','ChannelMessage.Read.All']],[['post_message','write']],''],
    ['gmail','Gmail','work','oauth2',['https://www.googleapis.com/auth/gmail.readonly'],[['search_mail','https://www.googleapis.com/auth/gmail.readonly'],['read_message','https://www.googleapis.com/auth/gmail.readonly']],[['send_mail','write']],''],
    ['outlook','Outlook Mail','work','oauth2',['Mail.Read','User.Read'],[['search_mail','Mail.Read'],['read_message','Mail.Read']],[['send_mail','write']],''],
    ['calendar','Google Calendar','work','oauth2',['https://www.googleapis.com/auth/calendar.readonly'],[['list_events','https://www.googleapis.com/auth/calendar.readonly']],[['create_event','write']],''],
    ['drive','Google Drive','work','oauth2',['https://www.googleapis.com/auth/drive.readonly'],[['search_files','https://www.googleapis.com/auth/drive.readonly'],['read_file','https://www.googleapis.com/auth/drive.readonly']],[['upload_file','write']],''],
    ['dropbox','Dropbox','work','oauth2',['files.metadata.read','files.content.read'],[['list_files','files.metadata.read'],['read_file','files.content.read']],[['upload_file','write']],''],
    ['gitlab','GitLab','build','oauth2',['read_api','read_user'],[['list_projects','read_api'],['list_issues','read_api']],[['create_issue','write']],''],
    ['bitbucket','Bitbucket','build','oauth2',['repository','issue'],[['list_repos','repository'],['list_issues','issue']],[['create_issue','write']],'scope names verify at registration'],
    ['vercel','Vercel','build','oauth2',['read:project','read:deployment'],[['list_projects','read:project'],['list_deployments','read:deployment']],[['deploy','public']],'deploy is public-class gated'],
    ['netlify','Netlify','build','oauth2',['read:sites','read:deploys'],[['list_sites','read:sites'],['list_deploys','read:deploys']],[['deploy','public']],'deploy is public-class gated'],
    ['supabase','Supabase','build','oauth2',['projects:read','database:read'],[['list_projects','projects:read'],['query_readonly','database:read']],[['apply_migration','write']],'readonly query only in read tier'],
    ['firebase','Firebase','build','oauth2',['https://www.googleapis.com/auth/firebase.readonly'],[['list_projects','https://www.googleapis.com/auth/firebase.readonly']],[['deploy','public']],''],
    ['figma','Figma','design','oauth2',['file_read','current_user:read'],[['read_file','file_read'],['whoami','current_user:read']],[['post_comment','write']],''],
    ['canva','Canva','design','oauth2',['design:content:read','profile:read'],[['list_designs','design:content:read']],[['create_design','write']],''],
    ['miro','Miro','design','oauth2',['boards:read'],[['list_boards','boards:read'],['read_board','boards:read']],[['create_item','write']],''],
    ['linkedin','LinkedIn','social','oauth2',['openid','profile','email'],[['whoami','profile']],[['publish_post','public']],'publish is public-class gated'],
    ['x_social','X','social','oauth2',['tweet.read','users.read'],[['read_timeline','tweet.read'],['whoami','users.read']],[['publish_post','public']],'publish is public-class gated'],
    ['youtube','YouTube','social','oauth2',['https://www.googleapis.com/auth/youtube.readonly'],[['list_videos','https://www.googleapis.com/auth/youtube.readonly'],['read_analytics','https://www.googleapis.com/auth/youtube.readonly']],[['upload_video','public']],''],
    ['instagram','Instagram','social','oauth2',['instagram_basic'],[['whoami','instagram_basic'],['list_media','instagram_basic']],[['publish_media','public']],''],
    ['reddit','Reddit','social','oauth2',['identity','read','history'],[['whoami','identity'],['read_posts','read']],[['submit_post','public']],''],
    ['stripe','Stripe','business','oauth2',['read_only'],[['list_charges','read_only'],['read_balance','read_only']],[['create_refund','spend'],['create_payment_link','spend']],'money actions spend-class gated'],
    ['shopify','Shopify','business','oauth2',['read_products','read_orders'],[['list_products','read_products'],['list_orders','read_orders']],[['create_discount','spend']],''],
    ['hubspot','HubSpot','business','oauth2',['crm.objects.contacts.read','crm.objects.deals.read'],[['list_contacts','crm.objects.contacts.read'],['list_deals','crm.objects.deals.read']],[['create_contact','write']],''],
    ['salesforce','Salesforce','business','oauth2',['api','openid'],[['query_records','api']],[['create_record','write']],'api scope narrowed by object permissions; verify at registration'],
    ['quickbooks','QuickBooks','business','oauth2',['com.intuit.quickbooks.accounting'],[['read_company','com.intuit.quickbooks.accounting'],['list_invoices','com.intuit.quickbooks.accounting']],[['create_invoice','spend']],''],
    ['zapier','Zapier','business','oauth2',['read:zaps'],[['list_zaps','read:zaps']],[['trigger_zap','write']],'trigger queues: downstream effects unknown'],
    ['airtable','Airtable','knowledge','oauth2',['data.records:read','schema.bases:read'],[['list_bases','schema.bases:read'],['list_records','data.records:read']],[['create_record','write']],''],
    ['obsidian','Obsidian','knowledge','none',['vault:read'],[['search_notes','vault:read'],['read_note','vault:read']],[['write_note','write']],'local vault dock, user-paired folder'],
    ['evernote','Evernote','knowledge','oauth2',['basic'],[['search_notes','basic'],['read_note','basic']],[['create_note','write']],''],
    ['confluence','Confluence','knowledge','oauth2',['read:confluence-content.all','read:confluence-user'],[['search_pages','read:confluence-content.all']],[['create_page','write']],''],
    ['wsl','WSL Terminal','terminals','none',['terminal:read'],[['list_distros','terminal:read'],['read_env_info','terminal:read']],[['exec_command','write']],'sandbox-first dock; exec never read-auto'],
    ['powershell','PowerShell','terminals','none',['terminal:read'],[['read_env_info','terminal:read'],['list_processes','terminal:read']],[['exec_command','write']],'sandbox-first dock; exec never read-auto'],
    ['ssh','SSH Host','terminals','none',['host:read'],[['read_host_info','host:read']],[['exec_command','write']],'user-paired host, key stays on user device'],
    ['tailscale','Tailscale','terminals','api_key',['devices:read'],[['list_devices','devices:read']],[['change_acl','write']],''],
    ['docker_hub','Docker Hub','build','api_key',['repo:read'],[['list_repos','repo:read'],['list_tags','repo:read']],[['push_image','public']],'']
  ];
  var CATALOG = DEFS.map(function (d) {
    return { connector_id: d[0], name: d[1], category: d[2], auth_type: d[3], live: false,
      scopes: d[4].slice(), read_scopes: d[4].slice(),
      actions: d[5].map(function (a) { return rd(a[0], a[1]); })
        .concat(d[6].map(function (a) { return wr(a[0], a[1]); })),
      note: d[7] || '', per_user: true, live_write: false,
      tier_label: 'PILOT — catalog manifest only, no live account' };
  });
  var BY_ID = {}; CATALOG.forEach(function (m) { BY_ID[m.connector_id] = m; });
  var WRITE_SCOPE_RE = /(write|post|send|manage|admin|delete|publish|upload|edit|create|full_access|:all$|\.all$)/i;
  // .all read scopes (Teams/Confluence) are provider read names; allowlisted explicitly.
  function validateScopes(connectorId, scopes) {
    var m = BY_ID[connectorId];
    if (!m) return { ok: false, problems: ['connector_unknown_fail_closed'] };
    var problems = [];
    if (!scopes || !scopes.length) problems.push('scopes_missing');
    (scopes || []).forEach(function (s) {
      if (m.read_scopes.indexOf(s) < 0) problems.push('scope_not_read_allowlisted:' + s);
      else if (WRITE_SCOPE_RE.test(s) && !/\.all$/i.test(s)) problems.push('scope_looks_write:' + s);
    });
    return { ok: problems.length === 0, problems: problems };
  }
  function validateCatalog() {
    var problems = [], seen = {};
    CATALOG.forEach(function (m) {
      var v = A.validateManifest(m);
      if (!v.ok) problems.push(m.connector_id + ':' + v.problems.join(','));
      if (seen[m.connector_id]) problems.push('duplicate_connector:' + m.connector_id);
      seen[m.connector_id] = true;
      var sv = validateScopes(m.connector_id, m.read_scopes);
      if (!sv.ok) problems.push(m.connector_id + ':' + sv.problems.join(','));
      m.actions.forEach(function (a) {
        if (a.class === 'read' && m.read_scopes.indexOf(a.scope) < 0)
          problems.push(m.connector_id + ':read_action_scope_not_allowlisted:' + a.action_id);
        if (a.class !== 'read' && a.scope !== null)
          problems.push(m.connector_id + ':gated_action_must_have_null_scope:' + a.action_id);
      });
    });
    return { ok: problems.length === 0, problems: problems, count: CATALOG.length, live_write: false };
  }
  function categories() {
    var seen = {}; CATALOG.forEach(function (m) { seen[m.category] = (seen[m.category] || 0) + 1; });
    return seen;
  }
  function search(query, category) {
    var q = String(query || '').toLowerCase();
    return CATALOG.filter(function (m) {
      if (category && m.category !== category) return false;
      return !q || m.name.toLowerCase().indexOf(q) >= 0 || m.connector_id.indexOf(q) >= 0
        || m.category.indexOf(q) >= 0;
    }).map(function (m) { return m.connector_id; });
  }
  function registryEntriesAll() {
    var out = [];
    CATALOG.forEach(function (m) { out = out.concat(A.registryEntries(m)); });
    return out;
  }
  function createCatalogConnector(connectorId, handler, ledger) {
    var m = BY_ID[connectorId];
    if (!m) throw new Error('connector_unknown_fail_closed');
    return A.createConnector(m, handler, ledger);
  }
  var api = { CATALOG: CATALOG, BY_ID: BY_ID, validateScopes: validateScopes,
    validateCatalog: validateCatalog, categories: categories, search: search,
    registryEntriesAll: registryEntriesAll, createCatalogConnector: createCatalogConnector,
    govern: A.govern, createLedger: A.createLedger, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaConnectorsCatalog = api;
})(typeof window !== 'undefined' ? window : globalThis);
