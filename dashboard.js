// NSE F&O AI Analyser — Complete Dashboard Server
// Run: node dashboard.js
// Open: http://localhost:4000

const express = require('express')
const axios   = require('axios')
const app     = express()
app.use(express.json())

const GROQ_KEY = process.env.GROQ_API_KEY || ''
const NSE      = 'http://localhost:3000'

// ── API ROUTES ────────────────────────────────────────────────

app.post('/analyse', async (req, res) => {
  const { symbol, symType, direction, oiChg, expiry, conviction, risk } = req.body
  if (!GROQ_KEY) return res.status(500).json({ error: 'GROQ_API_KEY not set' })
  try {
    const ep = symType === 'index' ? `${NSE}/api/index/options/${symbol}` : `${NSE}/api/equity/options/${symbol}`
    console.log('Fetching NSE:', ep)
    const { data: chain } = await axios.get(ep, { timeout: 12000 })
    console.log('NSE ok. Calling Groq...')
    const snippet = JSON.stringify(chain).substring(0, 5000)
    const isCall = direction === 'CALL'
    const prompt = `You are an expert NSE F&O trader. Live option chain for ${symbol}, expiry ${expiry}.
Direction: ${direction}, OI change: ${oiChg}, Conviction: ${conviction}, Risk: Rs${risk}
DATA: ${snippet}
Pick the BEST ${direction} strike from expiry "${expiry}". Use ACTUAL lastPrice values.
Reply ONLY valid JSON no markdown:
{"symbol":"${symbol}","cmp":0,"expiry":"${expiry}","direction":"${direction}","conviction":"${conviction}","oi_signal":"describe OI pattern","recommended_strike":0,"option_type":"${isCall?'CE':'PE'}","strike_type":"OTM","real_ltp":0,"real_iv":0,"real_oi":0,"real_oi_chg_pct":0,"real_volume":0,"real_delta":0,"real_theta":0,"lot_size":75,"total_cost":0,"entry_price":0,"target1":0,"target2":0,"stoploss":0,"prem_target1":0,"prem_target2":0,"prem_sl":0,"max_profit":0,"max_loss":0,"rr":"1:2","breakeven":0,"prob_itm":35,"prob_profit":30,"theta_day":0,"why_this_strike":"detailed reason","entry_timing":"specific entry guidance","exit_plan":"specific exit strategy","risks":["risk1","risk2","risk3"],"note":"overall verdict","alt_strike":0,"alt_reason":"why alternative","chain_rows":[{"strike":0,"ce_ltp":0,"pe_ltp":0,"ce_oi":0,"pe_oi":0,"ce_oi_chg_pct":0,"pe_oi_chg_pct":0,"iv":0,"ce_vol":0,"pe_vol":0}]}`
    const r = await axios.post('https://api.groq.com/openai/v1/chat/completions',
      { model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], max_tokens: 2500, temperature: 0.1 },
      { headers: { 'Authorization': 'Bearer ' + GROQ_KEY, 'Content-Type': 'application/json' }, timeout: 30000 }
    )
    const raw = r.data.choices[0].message.content
    const m = raw.match(/\{[\s\S]*\}/)
    if (!m) return res.status(500).json({ error: 'Parse failed', raw: raw.substring(0, 300) })
    res.json(JSON.parse(m[0]))
  } catch (e) {
    console.error('ERR:', e.message)
    res.status(500).json({ error: e.response?.data?.error?.message || e.message })
  }
})

app.get('/market-status', async (_, res) => {
  try { res.json(await (await axios.get(`${NSE}/api/marketStatus`, { timeout: 8000 })).data) }
  catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/indices', async (_, res) => {
  try { res.json(await (await axios.get(`${NSE}/api/allIndices`, { timeout: 8000 })).data) }
  catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/equity/:symbol', async (req, res) => {
  try { res.json(await (await axios.get(`${NSE}/api/equity/${req.params.symbol}`, { timeout: 8000 })).data) }
  catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/chain/:symbol', async (req, res) => {
  try { res.json(await (await axios.get(`${NSE}/api/equity/options/${req.params.symbol}`, { timeout: 12000 })).data) }
  catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/index-chain/:symbol', async (req, res) => {
  try { res.json(await (await axios.get(`${NSE}/api/index/options/${req.params.symbol}`, { timeout: 12000 })).data) }
  catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/technicals/:symbol', async (req, res) => {
  try { res.json(await (await axios.get(`${NSE}/api/equity/technicalIndicators/${req.params.symbol}`, { timeout: 15000 })).data) }
  catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/gainers-losers/:index', async (req, res) => {
  try { res.json(await (await axios.get(`${NSE}/api/gainersAndLosers/${encodeURIComponent(req.params.index)}`, { timeout: 10000 })).data) }
  catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/ai-insight', async (req, res) => {
  const { question, context } = req.body
  if (!GROQ_KEY) return res.status(500).json({ error: 'No GROQ_API_KEY' })
  try {
    const r = await axios.post('https://api.groq.com/openai/v1/chat/completions',
      { model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: `You are an expert NSE F&O trader. Context: ${context}\n\nQuestion: ${question}\n\nGive a concise, actionable answer in 3-5 sentences.` }], max_tokens: 500, temperature: 0.2 },
      { headers: { 'Authorization': 'Bearer ' + GROQ_KEY, 'Content-Type': 'application/json' }, timeout: 20000 }
    )
    res.json({ answer: r.data.choices[0].message.content })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// ── FRONTEND ──────────────────────────────────────────────────
app.get('/', (_, res) => res.sendFile(__dirname + '/dashboard.html'))
app.listen(4000, () => console.log(`
╔══════════════════════════════════════════╗
║  NSE F&O AI Dashboard                   ║
║  http://localhost:4000                   ║
║  Groq key: ${GROQ_KEY ? '✓ SET              ' : '✗ NOT SET - set GROQ_API_KEY'}    ║
╚══════════════════════════════════════════╝
`))
