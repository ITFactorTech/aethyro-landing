// Next-lane draft logic: connectors pilot + funnel. No live write, no network.
(function(root){'use strict';
var FUNNEL=['guest_trial_start','guest_task_complete','signup_start','signup_complete','pack_click','checkout_start','payment_attempt','credits_granted'];
function funnelCheck(events){var seen={},order=[],problems=[];
 (events||[]).forEach(function(e){if(FUNNEL.indexOf(e)<0)problems.push('unknown:'+e);
  else if(seen[e])problems.push('duplicate:'+e); else{seen[e]=1;order.push(e);}});
 var idx=order.map(function(e){return FUNNEL.indexOf(e);});
 for(var i=1;i<idx.length;i++)if(idx[i]<idx[i-1])problems.push('out_of_order');
 return{ok:problems.length===0,problems:problems,steps:order,
  conversion:{guest_to_signup:!!(seen.guest_task_complete&&seen.signup_complete),
   signup_to_checkout:!!(seen.signup_complete&&seen.checkout_start),
   checkout_to_credits:!!(seen.payment_attempt&&seen.credits_granted)},live_write:false};}
function connectorPilotGate(c){c=c||{};var problems=[];
 if(c.provider!=='github')problems.push('first_pilot_github_only');
 if(c.per_user!==true)problems.push('per_user_required');
 if(c.shared_backend_account)problems.push('shared_account_forbidden');
 (c.scopes||[]).forEach(function(s){if(['read:user','repo:status','read:org'].indexOf(s)<0)problems.push('scope_not_minimal_read:'+s);});
 if(c.write)problems.push('write_forbidden_pilot');
 if(c.spend||c.public)problems.push('spend_public_denied');
 if(!c.governor||!c.quarantine||!c.ledger)problems.push('governor_quarantine_ledger_required');
 return{ok:problems.length===0,problems:problems,live_write:false,
  gated_taps:['oauth_app_registration','production_vault_callbacks','first_real_read_pilot']};}
var api={FUNNEL:FUNNEL,funnelCheck:funnelCheck,connectorPilotGate:connectorPilotGate,live_write:false};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.ArenaNextLane=api;
})(typeof window!=='undefined'?window:globalThis);
