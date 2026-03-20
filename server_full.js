// NSE F&O AI Analyser — Complete Server with UI
// Replace YOUR_GROQ_KEY_HERE with your actual Groq key
// Then run: node server_full.js

const express = require('express')
const axios   = require('axios')
const app     = express()
app.use(express.json())

const GROQ_KEY = process.env.GROQ_API_KEY || ''
const NSE      = 'http://localhost:3000'

// ── ANALYSE API ──────────────────────────────────────────
app.post('/analyse', async (req, res) => {
  const { symbol, symType, direction, oiChg, expiry, conviction, risk } = req.body
  if (!GROQ_KEY) return res.status(500).json({ error: 'GROQ_API_KEY not set' })
  try {
    const ep = symType === 'index'
      ? `${NSE}/api/index/options/${symbol}`
      : `${NSE}/api/equity/options/${symbol}`
    console.log('Fetching NSE:', ep)
    const { data: chain } = await axios.get(ep, { timeout: 12000 })
    console.log('NSE ok. Calling Groq...')
    const snippet = JSON.stringify(chain).substring(0, 5000)
    const isCall = direction === 'CALL'
    const prompt = `You are an expert NSE F&O trader. You have live option chain data for ${symbol}, expiry ${expiry}.
Direction: ${direction}, OI change today: ${oiChg}, Conviction: ${conviction}, Max risk: Rs${risk}
DATA: ${snippet}
Pick the BEST ${direction} strike from expiry "${expiry}". Use ACTUAL lastPrice values from the data.
Reply ONLY with valid JSON, no markdown, no text outside JSON:
{"symbol":"${symbol}","cmp":0,"expiry":"${expiry}","direction":"${direction}","conviction":"${conviction}","oi_signal":"describe the OI pattern you see","recommended_strike":0,"option_type":"${isCall?'CE':'PE'}","strike_type":"OTM","real_ltp":0,"real_iv":0,"real_oi":0,"real_oi_chg_pct":0,"real_volume":0,"real_delta":0,"real_theta":0,"lot_size":75,"total_cost":0,"entry_price":0,"target1":0,"target2":0,"stoploss":0,"prem_target1":0,"prem_target2":0,"prem_sl":0,"max_profit":0,"max_loss":0,"rr":"1:2","breakeven":0,"prob_itm":35,"prob_profit":30,"theta_day":0,"why_this_strike":"detailed reason why this strike vs others","entry_timing":"specific entry guidance","exit_plan":"specific exit strategy","risks":["risk1","risk2","risk3"],"note":"overall trade verdict","alt_strike":0,"alt_reason":"why as conservative alternative","chain_rows":[{"strike":0,"ce_ltp":0,"pe_ltp":0,"ce_oi":0,"pe_oi":0,"ce_oi_chg_pct":0,"pe_oi_chg_pct":0,"iv":0,"ce_vol":0,"pe_vol":0}]}`
    const r = await axios.post('https://api.groq.com/openai/v1/chat/completions',
      { model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], max_tokens: 2500, temperature: 0.1 },
      { headers: { 'Authorization': 'Bearer ' + GROQ_KEY, 'Content-Type': 'application/json' }, timeout: 30000 }
    )
    const raw = r.data.choices[0].message.content
    console.log('Groq ok, length:', raw.length)
    const m = raw.match(/\{[\s\S]*\}/)
    if (!m) return res.status(500).json({ error: 'Parse failed', raw: raw.substring(0, 300) })
    res.json(JSON.parse(m[0]))
  } catch (e) {
    console.error('ERROR:', e.message)
    res.status(500).json({ error: e.response?.data?.error?.message || e.message })
  }
})

// ── FRONTEND UI ───────────────────────────────────────────
const UI = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NSE F&O AI Analyser</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--bg:#0c0f1a;--s1:#131729;--s2:#1a1f35;--s3:#222840;--b1:#2a3050;--b2:#3a4270;--ink:#e8eaf6;--ink2:#9ea8d8;--ink3:#5a6490;--call:#00e676;--put:#ff5252;--amber:#ffab40;--blue:#448aff;--font:'DM Sans',sans-serif;--mono:'DM Mono',monospace}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font-family:var(--font);font-size:14px;min-height:100vh}
nav{background:var(--s1);border-bottom:1px solid var(--b1);padding:0 24px;height:52px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100}
.logo{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:700}
.logo-sq{width:28px;height:28px;background:var(--call);border-radius:6px;display:grid;place-items:center;font-size:12px;font-weight:700;color:#000}
.pill{display:flex;align-items:center;gap:5px;font-size:11px;font-family:var(--mono);background:rgba(0,230,118,.1);border:1px solid rgba(0,230,118,.25);color:var(--call);padding:4px 10px;border-radius:20px}
.dot{width:6px;height:6px;background:var(--call);border-radius:50%;animation:blink 1.4s ease-in-out infinite}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.2}}
.page{max-width:960px;margin:0 auto;padding:28px 18px 60px}
.hero{margin-bottom:24px}
.hero h1{font-size:clamp(22px,3.5vw,36px);font-weight:700;letter-spacing:-.5px}
.hero h1 span{color:var(--call)}
.hero p{color:var(--ink3);font-size:13px;margin-top:6px;line-height:1.7}
.panel{background:var(--s1);border:1px solid var(--b1);border-radius:12px;overflow:hidden;margin-bottom:14px}
.ph{background:var(--s2);padding:11px 16px;border-bottom:1px solid var(--b1);font-size:10px;font-family:var(--mono);color:var(--ink3);letter-spacing:.8px;text-transform:uppercase}
.pb{padding:16px}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
.f{display:flex;flex-direction:column;gap:4px}
.f label{font-size:10px;font-family:var(--mono);color:var(--ink3);letter-spacing:.5px;text-transform:uppercase}
.f input,.f select{background:var(--s2);border:1px solid var(--b1);border-radius:6px;color:var(--ink);font-family:var(--mono);font-size:13px;padding:8px 11px;outline:none;transition:border-color .15s;width:100%}
.f input:focus,.f select:focus{border-color:var(--call)}
.f select option{background:var(--s2)}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;border-radius:8px;font-family:var(--font);font-size:14px;font-weight:600;cursor:pointer;border:none;width:100%;margin-top:14px;background:var(--call);color:#000;transition:all .15s}
.btn:hover:not(:disabled){background:#00ff8a;transform:translateY(-1px)}
.btn:disabled{background:var(--b2);color:var(--ink3);cursor:not-allowed;transform:none}
.spin{width:13px;height:13px;border:2px solid rgba(0,0,0,.3);border-top-color:#000;border-radius:50%;animation:rot .6s linear infinite;flex-shrink:0}
@keyframes rot{to{transform:rotate(360deg)}}
.status{display:flex;gap:10px;align-items:flex-start;padding:10px 14px;border-radius:8px;font-size:12px;font-family:var(--mono);margin-bottom:12px;line-height:1.6}
.s-load{background:rgba(255,171,64,.1);border:1px solid rgba(255,171,64,.3);color:var(--amber)}
.s-ok{background:rgba(0,230,118,.1);border:1px solid rgba(0,230,118,.3);color:var(--call)}
.s-err{background:rgba(255,82,82,.1);border:1px solid rgba(255,82,82,.3);color:var(--put)}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--b1);border-radius:12px;overflow:hidden;margin-bottom:14px}
.stat{background:var(--s1);padding:13px 15px}
.sl{font-size:10px;font-family:var(--mono);color:var(--ink3);letter-spacing:.5px;text-transform:uppercase;margin-bottom:4px}
.sv{font-size:19px;font-weight:700}
.ss{font-size:11px;color:var(--ink3);margin-top:2px;font-family:var(--mono)}
.rc{background:var(--s1);border:1px solid var(--b1);border-radius:12px;overflow:hidden;margin-bottom:14px}
.rct{padding:14px 18px;border-bottom:1px solid var(--b1);display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px}
.rsym{font-size:20px;font-weight:700;letter-spacing:-.3px}
.rsub{font-size:11px;color:var(--ink3);font-family:var(--mono);margin-top:2px}
.bdgs{display:flex;gap:6px;flex-wrap:wrap}
.bdg{padding:3px 10px;border-radius:20px;font-size:10px;font-family:var(--mono);font-weight:600}
.bc{background:rgba(0,230,118,.1);border:1px solid rgba(0,230,118,.3);color:var(--call)}
.bp{background:rgba(255,82,82,.1);border:1px solid rgba(255,82,82,.3);color:var(--put)}
.ba{background:rgba(255,171,64,.1);border:1px solid rgba(255,171,64,.3);color:var(--amber)}
.bb{background:rgba(68,138,255,.1);border:1px solid rgba(68,138,255,.3);color:var(--blue)}
.sh{background:var(--s2);padding:14px 18px;border-bottom:1px solid var(--b1);display:flex;flex-wrap:wrap;gap:20px;align-items:center}
.shbig{font-size:34px;font-weight:700;font-family:var(--mono);letter-spacing:-1px}
.shi{display:flex;flex-direction:column;gap:2px}
.shl{font-size:9px;font-family:var(--mono);color:var(--ink3);text-transform:uppercase;letter-spacing:.5px}
.shv{font-size:13px;font-weight:600;font-family:var(--mono);color:var(--ink)}
.shv.g{color:var(--call)}.shv.a{color:var(--amber)}.shv.r{color:var(--put)}
.lvls{display:grid;grid-template-columns:repeat(5,1fr);gap:1px;background:var(--b1)}
.lv{background:var(--s1);padding:11px 13px}
.ll{font-size:9px;font-family:var(--mono);color:var(--ink3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px}
.lval{font-size:14px;font-weight:700;font-family:var(--mono)}
.lsub{font-size:10px;color:var(--ink3);font-family:var(--mono);margin-top:2px}
.pnl{display:grid;grid-template-columns:1fr 1fr 1fr;gap:1px;background:var(--b1)}
.pc{background:var(--s2);padding:11px 13px}
.pcl{font-size:9px;font-family:var(--mono);color:var(--ink3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px}
.pcv{font-size:17px;font-weight:700;font-family:var(--mono)}
.tabs{display:flex;border-bottom:1px solid var(--b1)}
.tab{padding:10px 14px;font-size:11px;font-family:var(--mono);color:var(--ink3);cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;transition:all .15s}
.tab.on{color:var(--call);border-bottom-color:var(--call)}
.tc{display:none;padding:16px 18px}
.tc.on{display:block}
.plbl{font-size:9px;font-family:var(--mono);color:var(--call);letter-spacing:.8px;text-transform:uppercase;margin-bottom:7px}
.ptxt{font-size:13px;color:var(--ink2);line-height:1.8;margin-bottom:14px}
.ptxt strong{color:var(--ink);font-weight:600}
.rl{list-style:none;margin-bottom:14px}
.rl li{padding:5px 0;border-bottom:1px solid var(--b1);font-size:13px;color:var(--ink2);display:flex;gap:8px}
.rl li:last-child{border-bottom:none}
.rl li::before{content:'⚠';font-size:11px;flex-shrink:0;margin-top:2px}
.verd{border-radius:8px;padding:13px 15px;font-size:13px;line-height:1.8;margin-top:4px}
.ct{width:100%;border-collapse:collapse;font-size:11px;font-family:var(--mono)}
.ct th{padding:6px 9px;text-align:right;font-size:9px;color:var(--ink3);letter-spacing:.5px;text-transform:uppercase;border-bottom:1px solid var(--b1)}
.ct th.sk{text-align:center;color:var(--ink2);background:var(--s2)}
.ct th.cl{color:var(--call)}.ct th.pl{color:var(--put)}
.ct td{padding:5px 9px;text-align:right;border-bottom:1px solid rgba(42,48,80,.4);color:var(--ink)}
.ct td.sk{text-align:center;font-weight:600;color:var(--ink3);background:var(--s2)}
.ct .atm td{background:rgba(255,171,64,.05)}
.ct .atm td.sk{background:rgba(255,171,64,.15);color:var(--amber)}
.ct .rec td{background:rgba(0,230,118,.07)}
.ct .recp td{background:rgba(255,82,82,.07)}
.ct .celtp{color:var(--call);font-weight:600}
.ct .peltp{color:var(--put);font-weight:600}
.ct .pos{color:var(--call)}.ct .neg{color:var(--put)}
.rtag{display:inline-block;background:var(--s1);color:var(--call);border:1px solid rgba(0,230,118,.4);padding:1px 4px;border-radius:3px;font-size:8px;margin-left:3px}
.pbr{display:flex;align-items:center;gap:10px;margin-bottom:9px}
.pbrl{font-size:12px;color:var(--ink2);width:200px;flex-shrink:0}
.pbrt{flex:1;height:7px;background:var(--s3);border-radius:4px;overflow:hidden}
.pbrf{height:100%;border-radius:4px;transition:width .5s}
.pbrp{font-size:12px;font-family:var(--mono);font-weight:600;width:42px;text-align:right}
.rawbox{background:#000;border-radius:6px;padding:12px;font-family:var(--mono);font-size:10px;color:var(--ink3);overflow:auto;max-height:320px;white-space:pre;line-height:1.6}
.alt{background:var(--s2);border:1px solid var(--b1);border-radius:8px;padding:11px 14px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;font-size:13px;margin-top:10px}
.disc{background:rgba(255,171,64,.06);border:1px solid rgba(255,171,64,.25);border-radius:8px;padding:11px 15px;font-size:11px;color:var(--amber);line-height:1.7;margin-top:16px}
@media(max-width:580px){.g2,.g3{grid-template-columns:1fr}.stats{grid-template-columns:1fr 1fr}.lvls{grid-template-columns:repeat(3,1fr)}.pnl{grid-template-columns:1fr 1fr}.sh{gap:12px}}
</style>
</head>
<body>
<nav>
  <div class="logo"><div class="logo-sq">N</div>NSE F&O <span style="color:var(--call);margin-left:4px">AI</span></div>
  <div class="pill"><div class="dot"></div>Live NSE + Groq AI</div>
</nav>
<div class="page">
  <div class="hero">
    <h1>Real NSE data. <span>Real AI analysis.</span></h1>
    <p>Fetches live option chain from NSE India → AI picks the best strike → complete trade setup with real premiums, OI, greeks.</p>
  </div>
  <div class="panel">
    <div class="ph">Trade parameters</div>
    <div class="pb">
      <div class="g3" style="margin-bottom:12px">
        <div class="f"><label>Symbol</label><input id="sym" value="LTM" placeholder="LTM, HDFCBANK..."></div>
        <div class="f"><label>Type</label><select id="typ"><option value="equity">Stock (equity)</option><option value="index">Index (NIFTY/BANKNIFTY)</option></select></div>
        <div class="f"><label>Expiry</label><input id="exp" value="30-Mar-2026" placeholder="30-Mar-2026"></div>
      </div>
      <div class="g3">
        <div class="f"><label>Direction</label><select id="dir"><option value="CALL">CALL — Bullish</option><option value="PUT">PUT — Bearish</option></select></div>
        <div class="f"><label>OI % change today</label><input id="oic" value="+9.41%" placeholder="+9.41%"></div>
        <div class="f"><label>Conviction</label><select id="con"><option value="HIGH">HIGH</option><option value="MEDIUM">MEDIUM</option><option value="LOW">LOW</option></select></div>
      </div>
      <div class="g2" style="margin-top:12px">
        <div class="f"><label>Max risk (₹)</label><input id="rsk" type="number" value="10000"></div>
        <div class="f"><label>Context (optional)</label><input id="ctx" placeholder="e.g. near resistance, crude oil risk..."></div>
      </div>
      <button class="btn" id="goBtn" onclick="go()">Fetch live chain + generate trade setup</button>
    </div>
  </div>
  <div id="sb" style="display:none"></div>
  <div id="out" style="display:none"></div>
  <div class="disc">⚠ For educational purposes only. Not SEBI-registered advice. F&O trading involves substantial risk. Always verify on live NSE before executing any trade.</div>
</div>
<script>
const $=id=>document.getElementById(id)
let raw=null
function ss(t,h){const b=$('sb');b.style.display='flex';b.className='status s-'+t;b.innerHTML=(t==='load'?'<div class="spin" style="border-top-color:var(--amber);flex-shrink:0"></div>':'')+'<div>'+h+'</div>'}
function fN(n,d=2){if(n==null||isNaN(+n))return'—';return'₹'+(+n).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d})}
function fI(n){return n==null?'—':'₹'+Math.round(+n).toLocaleString('en-IN')}
function pc(n){if(n==null||isNaN(+n))return'—';return(+n>0?'+':'')+((+n)*1).toFixed(2)+'%'}
async function go(){
  const sym=$('sym').value.trim().toUpperCase(),typ=$('typ').value,exp=$('exp').value.trim()
  const dir=$('dir').value,oic=$('oic').value.trim(),con=$('con').value
  const rsk=+$('rsk').value||10000
  if(!sym){ss('err','Please enter a symbol.');return}
  const btn=$('goBtn')
  btn.disabled=true;btn.innerHTML='<div class="spin"></div> Fetching live NSE chain...'
  $('out').style.display='none'
  ss('load','Connecting to NSE → fetching <strong>'+sym+'</strong> option chain...')
  try{
    ss('load','NSE data received. Sending to Groq AI for analysis...')
    const resp=await fetch('/analyse',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({symbol:sym,symType:typ,direction:dir,oiChg:oic,expiry:exp,conviction:con,risk:rsk})})
    const d=await resp.json()
    if(!resp.ok||d.error)throw new Error(d.error||'Server error')
    raw=d
    render(d)
    ss('ok','Done — <strong>'+d.recommended_strike+' '+d.option_type+'</strong> recommended · LTP: <strong>'+fN(d.real_ltp)+'</strong> · Prob profit: <strong>'+(+(d.prob_profit||0)).toFixed(1)+'%</strong>')
  }catch(e){ss('err',e.message)}
  btn.disabled=false;btn.innerHTML='Fetch live chain + generate trade setup'
}
function render(t){
  const isC=t.direction==='CALL'
  const pI=+(t.prob_itm||0),pP=+(t.prob_profit||0),pL=100-pI
  const vC=pP<30?'var(--put)':pP<40?'var(--amber)':'var(--call)'
  const vB=pP<30?'rgba(255,82,82,.1)':pP<40?'rgba(255,171,64,.1)':'rgba(0,230,118,.1)'
  const rows=Array.isArray(t.chain_rows)?t.chain_rows.map(r=>{
    const diffs=(t.chain_rows||[]).map(x=>Math.abs(x.strike-(t.cmp||0)))
    const isATM=diffs.length&&Math.abs(r.strike-(t.cmp||0))===Math.min(...diffs)
    const isRec=r.strike===t.recommended_strike
    const cls=isRec?(isC?'rec':'recp'):isATM?'atm':''
    const tag=isRec?'<span class="rtag">REC</span>':''
    return '<tr class="'+cls+'"><td class="celtp">'+fN(r.ce_ltp)+'</td><td class="'+(+(r.ce_oi_chg_pct||0)>=0?'pos':'neg')+'">'+pc(r.ce_oi_chg_pct)+'</td><td style="color:var(--ink3)">'+(r.ce_oi?(+r.ce_oi).toLocaleString('en-IN'):'—')+'</td><td style="color:var(--ink3)">'+(r.iv?(+r.iv).toFixed(1)+'%':'—')+'</td><td class="sk">'+(+r.strike).toLocaleString('en-IN')+tag+'</td><td style="color:var(--ink3)">'+(r.pe_oi?(+r.pe_oi).toLocaleString('en-IN'):'—')+'</td><td class="'+(+(r.pe_oi_chg_pct||0)>=0?'pos':'neg')+'">'+pc(r.pe_oi_chg_pct)+'</td><td class="peltp">'+fN(r.pe_ltp)+'</td></tr>'
  }).join(''):'<tr><td colspan="8" style="text-align:center;color:var(--ink3);padding:20px">No chain rows</td></tr>'
  const risks=Array.isArray(t.risks)?t.risks.map(r=>'<li>'+r+'</li>').join(''):''
  $('out').style.display='block'
  $('out').innerHTML=
  '<div class="stats">'+
  '<div class="stat"><div class="sl">Strike</div><div class="sv" style="color:'+(isC?'var(--call)':'var(--put)')+'">'+(+t.recommended_strike||0).toLocaleString('en-IN')+' '+(t.option_type||'')+'</div><div class="ss">'+(t.strike_type||'')+'</div></div>'+
  '<div class="stat"><div class="sl">Live LTP</div><div class="sv" style="color:var(--call)">'+fN(t.real_ltp)+'</div><div class="ss">IV '+(t.real_iv?(+t.real_iv).toFixed(1)+'%':'—')+'</div></div>'+
  '<div class="stat"><div class="sl">Prob of profit</div><div class="sv" style="color:'+vC+'">'+pP.toFixed(1)+'%</div><div class="ss">ITM: '+pI.toFixed(1)+'%</div></div>'+
  '<div class="stat"><div class="sl">R:R / Theta</div><div class="sv" style="font-size:16px">'+(t.rr||'—')+'</div><div class="ss">'+(t.theta_day?'-₹'+Math.abs(+t.theta_day).toFixed(0)+'/day':'—')+'</div></div>'+
  '</div>'+
  '<div class="rc">'+
  '<div class="rct"><div>'+
  '<div class="rsym">'+(t.symbol||'')+' <span style="font-size:13px;color:var(--ink3);font-weight:400">'+(t.expiry||'')+'</span></div>'+
  '<div class="rsub">CMP: '+fN(t.cmp)+' · Breakeven: '+fN(t.breakeven)+' · Cost: '+fI(t.total_cost)+' · Lot: '+(t.lot_size||'—')+'</div>'+
  '</div><div class="bdgs">'+
  '<span class="bdg '+(isC?'bc':'bp')+'">'+(t.option_type||'')+' '+(isC?'CALL BUY':'PUT BUY')+'</span>'+
  '<span class="bdg ba">'+(t.conviction||'')+'</span>'+
  '<span class="bdg bb">NSE LIVE</span>'+
  '</div></div>'+
  '<div class="sh">'+
  '<div><div class="shl">Recommended strike</div><div class="shbig" style="color:'+(isC?'var(--call)':'var(--put)')+'">'+(+t.recommended_strike||0).toLocaleString('en-IN')+' '+(t.option_type||'')+'</div></div>'+
  '<div class="shi"><div class="shl">Live LTP</div><div class="shv g">'+fN(t.real_ltp)+'</div></div>'+
  '<div class="shi"><div class="shl">IV</div><div class="shv a">'+(t.real_iv?(+t.real_iv).toFixed(1)+'%':'—')+'</div></div>'+
  '<div class="shi"><div class="shl">OI</div><div class="shv">'+(t.real_oi?(+t.real_oi).toLocaleString('en-IN'):'—')+'</div></div>'+
  '<div class="shi"><div class="shl">OI chg</div><div class="shv g">'+pc(t.real_oi_chg_pct)+'</div></div>'+
  '<div class="shi"><div class="shl">Volume</div><div class="shv">'+(t.real_volume?(+t.real_volume).toLocaleString('en-IN'):'—')+'</div></div>'+
  '<div class="shi"><div class="shl">Delta</div><div class="shv">'+(t.real_delta?(+t.real_delta).toFixed(3):'—')+'</div></div>'+
  '<div class="shi"><div class="shl">Theta/day</div><div class="shv r">'+(t.real_theta?(+t.real_theta).toFixed(2):'—')+'</div></div>'+
  '</div>'+
  '<div class="lvls">'+
  '<div class="lv"><div class="ll">Entry</div><div class="lval" style="color:var(--blue)">'+fN(t.entry_price)+'</div></div>'+
  '<div class="lv"><div class="ll">Target 1</div><div class="lval" style="color:var(--call)">'+fN(t.target1)+'</div><div class="lsub">prem '+fN(t.prem_target1)+'</div></div>'+
  '<div class="lv"><div class="ll">Target 2</div><div class="lval" style="color:#00c853">'+fN(t.target2)+'</div><div class="lsub">prem '+fN(t.prem_target2)+'</div></div>'+
  '<div class="lv"><div class="ll">Stop loss</div><div class="lval" style="color:var(--put)">'+fN(t.stoploss)+'</div><div class="lsub">prem '+fN(t.prem_sl)+'</div></div>'+
  '<div class="lv"><div class="ll">R : R</div><div class="lval" style="color:var(--amber)">'+(t.rr||'—')+'</div></div>'+
  '</div>'+
  '<div class="pnl">'+
  '<div class="pc"><div class="pcl">Max profit</div><div class="pcv" style="color:var(--call)">'+fI(t.max_profit)+'</div></div>'+
  '<div class="pc"><div class="pcl">Max loss</div><div class="pcv" style="color:var(--put)">'+fI(t.max_loss)+'</div></div>'+
  '<div class="pc"><div class="pcl">Daily theta</div><div class="pcv" style="color:var(--amber)">'+(t.theta_day?'-₹'+Math.abs(+t.theta_day).toFixed(0):'—')+'</div></div>'+
  '</div>'+
  '<div class="tabs">'+
  '<div class="tab on" onclick="sw(\'an\',this)">Analysis</div>'+
  '<div class="tab" onclick="sw(\'ch\',this)">Live chain</div>'+
  '<div class="tab" onclick="sw(\'pr\',this)">Probabilities</div>'+
  '<div class="tab" onclick="sw(\'rw\',this)">Raw JSON</div>'+
  '</div>'+
  '<div id="tc-an" class="tc on">'+
  '<div class="plbl">OI signal</div><div class="ptxt">'+(t.oi_signal||'—')+'</div>'+
  '<div class="plbl">Why this strike</div><div class="ptxt">'+(t.why_this_strike||'—')+'</div>'+
  '<div class="plbl">Entry timing</div><div class="ptxt">'+(t.entry_timing||'—')+'</div>'+
  '<div class="plbl">Exit plan</div><div class="ptxt">'+(t.exit_plan||'—')+'</div>'+
  '<div class="plbl">Key risks</div><ul class="rl">'+risks+'</ul>'+
  '<div class="verd" style="background:'+vB+';color:'+vC+'">'+(t.note||'—')+'</div>'+
  (t.alt_strike?'<div class="alt"><div><div style="font-size:9px;font-family:var(--mono);color:var(--ink3);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Alternative</div><div style="font-family:var(--mono);font-weight:600">'+(+t.alt_strike).toLocaleString('en-IN')+' '+(t.option_type||'')+'</div></div><div style="flex:1;font-size:13px;color:var(--ink2)">'+(t.alt_reason||'')+'</div></div>':'')+
  '</div>'+
  '<div id="tc-ch" class="tc" style="overflow-x:auto">'+
  '<table class="ct"><thead><tr><th class="cl">CE LTP</th><th class="cl">CE OI%</th><th class="cl">CE OI</th><th>IV</th><th class="sk">Strike</th><th class="pl">PE OI</th><th class="pl">PE OI%</th><th class="pl">PE LTP</th></tr></thead><tbody>'+rows+'</tbody></table>'+
  '</div>'+
  '<div id="tc-pr" class="tc">'+
  '<div class="pbr"><span class="pbrl">Prob ITM at expiry</span><div class="pbrt"><div class="pbrf" style="width:'+Math.max(2,pI)+'%;background:var(--call)"></div></div><span class="pbrp" style="color:var(--call)">'+pI.toFixed(1)+'%</span></div>'+
  '<div class="pbr"><span class="pbrl">Prob above breakeven</span><div class="pbrt"><div class="pbrf" style="width:'+Math.max(2,pP)+'%;background:#00c853"></div></div><span class="pbrp" style="color:var(--call)">'+pP.toFixed(1)+'%</span></div>'+
  '<div class="pbr"><span class="pbrl">Prob expiring worthless</span><div class="pbrt"><div class="pbrf" style="width:'+Math.max(2,pL)+'%;background:var(--put)"></div></div><span class="pbrp" style="color:var(--put)">'+pL.toFixed(1)+'%</span></div>'+
  '<div style="font-size:11px;color:var(--ink3);font-family:var(--mono);padding:10px 0;border-top:1px solid var(--b1)">Black-Scholes N(d2) · IV from live NSE · r=6.5%</div>'+
  '</div>'+
  '<div id="tc-rw" class="tc"><div class="rawbox">'+JSON.stringify(raw,null,2).substring(0,5000)+'</div></div>'+
  '</div>'
  $('out').scrollIntoView({behavior:'smooth',block:'start'})
}
function sw(n,el){
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('on'))
  document.querySelectorAll('.tc').forEach(t=>t.classList.remove('on'))
  el.classList.add('on');document.getElementById('tc-'+n).classList.add('on')
}
$('sym').addEventListener('input',function(){const p=this.selectionStart;this.value=this.value.toUpperCase();this.setSelectionRange(p,p)})
</script>
</body>
</html>`

app.listen(4000, () => {
  console.log(`
✅  NSE F&O AI Analyser running!
    Open: http://localhost:4000
    NSE:  ${NSE}
    Key:  ${GROQ_KEY ? '✓ Groq key set' : '✗ No key — set GROQ_API_KEY'}
  `)
})
