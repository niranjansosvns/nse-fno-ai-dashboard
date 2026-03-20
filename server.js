const express=require('express')
const axios=require('axios')
const app=express()
app.use(express.json())
const KEY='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'
console.log('Key loaded:',KEY?'YES '+KEY.substring(0,8)+'...':'NO')
app.post('/analyse',async(req,res)=>{
  const{symbol,symType,direction,oiChg,expiry,conviction,risk}=req.body
  try{
    const ep=symType==='index'?`http://localhost:3000/api/index/options/${symbol}`:`http://localhost:3000/api/equity/options/${symbol}`
    console.log('Fetching NSE:',ep)
    const{data:chainData}=await axios.get(ep,{timeout:12000})
    console.log('NSE ok, calling Groq...')
    const snippet=JSON.stringify(chainData).substring(0,5000)
    const prompt=`You are an NSE F&O expert. Live option chain for ${symbol}, expiry ${expiry}. Direction:${direction}, OI:${oiChg}, Conviction:${conviction}, Risk:Rs${risk}. DATA:${snippet}. Pick best ${direction} strike from expiry "${expiry}". Use actual lastPrice. Reply ONLY valid JSON no markdown: {"symbol":"${symbol}","cmp":0,"expiry":"${expiry}","direction":"${direction}","conviction":"${conviction}","oi_signal":"","recommended_strike":0,"option_type":"CE","strike_type":"OTM","real_ltp":0,"real_iv":0,"real_oi":0,"real_oi_chg_pct":0,"real_volume":0,"real_delta":0,"real_theta":0,"lot_size":75,"total_cost":0,"entry_price":0,"target1":0,"target2":0,"stoploss":0,"prem_target1":0,"prem_target2":0,"prem_sl":0,"max_profit":0,"max_loss":0,"rr":"1:2","breakeven":0,"prob_itm":35,"prob_profit":30,"theta_day":0,"why_this_strike":"","entry_timing":"","exit_plan":"","risks":[],"note":"","alt_strike":0,"alt_reason":"","chain_rows":[]}`
    const r=await axios.post('https://api.groq.com/openai/v1/chat/completions',
      {model:'llama-3.3-70b-versatile',messages:[{role:'user',content:prompt}],max_tokens:2500,temperature:0.1},
      {headers:{'Authorization':'Bearer '+KEY,'Content-Type':'application/json'},timeout:30000}
    )
    const raw=r.data.choices[0].message.content
    console.log('Groq ok, length:',raw.length)
    const m=raw.match(/\{[\s\S]*\}/)
    if(!m)return res.status(500).json({error:'Parse failed',raw:raw.substring(0,300)})
    res.json(JSON.parse(m[0]))
  }catch(e){
    console.error('ERROR:',e.message)
    res.status(500).json({error:e.response?.data?.error?.message||e.message})
  }
})
app.get('/',(_,res)=>res.send('OK'))
app.listen(4000,()=>console.log('Server at http://localhost:4000'))
