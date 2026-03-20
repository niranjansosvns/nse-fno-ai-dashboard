const express=require('express')
const axios=require('axios')
const app=express()
app.use(express.json())
const GROQ_KEY=process.env.GROQ_API_KEY||''
const NSE='http://localhost:3000'

app.post('/analyse',async(req,res)=>{
  const{symbol,symType,direction,oiChg,expiry,conviction,risk}=req.body
  if(!GROQ_KEY)return res.status(500).json({error:'No GROQ_API_KEY'})
  try{
    const ep=symType==='index'?NSE+'/api/index/options/'+symbol:NSE+'/api/equity/options/'+symbol
    console.log('Fetching:',ep)
    const{data:chain}=await axios.get(ep,{timeout:12000})
    console.log('NSE ok. Calling Groq...')
    const snippet=JSON.stringify(chain).substring(0,5000)
    const prompt='You are an NSE F&O expert. Live option chain for '+symbol+', expiry '+expiry+'. Direction:'+direction+', OI:'+oiChg+', Conviction:'+conviction+', Risk:Rs'+risk+'. DATA:'+snippet+'. Pick best '+direction+' strike. Use actual lastPrice. Reply ONLY valid JSON: {"symbol":"'+symbol+'","cmp":0,"expiry":"'+expiry+'","direction":"'+direction+'","conviction":"'+conviction+'","oi_signal":"OI pattern","recommended_strike":0,"option_type":"'+(direction==='CALL'?'CE':'PE')+'","strike_type":"OTM","real_ltp":0,"real_iv":0,"real_oi":0,"real_oi_chg_pct":0,"real_volume":0,"real_delta":0,"real_theta":0,"lot_size":75,"total_cost":0,"entry_price":0,"target1":0,"target2":0,"stoploss":0,"prem_target1":0,"prem_target2":0,"prem_sl":0,"max_profit":0,"max_loss":0,"rr":"1:2","breakeven":0,"prob_itm":35,"prob_profit":30,"theta_day":0,"why_this_strike":"reason","entry_timing":"when","exit_plan":"how","risks":["r1","r2","r3"],"note":"verdict","alt_strike":0,"alt_reason":"why","chain_rows":[{"strike":0,"ce_ltp":0,"pe_ltp":0,"ce_oi":0,"pe_oi":0,"ce_oi_chg_pct":0,"pe_oi_chg_pct":0,"iv":0,"ce_vol":0,"pe_vol":0}]}'
    const r=await axios.post('https://api.groq.com/openai/v1/chat/completions',
      {model:'llama-3.3-70b-versatile',messages:[{role:'user',content:prompt}],max_tokens:2500,temperature:0.1},
      {headers:{'Authorization':'Bearer '+GROQ_KEY,'Content-Type':'application/json'},timeout:30000}
    )
    const raw=r.data.choices[0].message.content
    console.log('Groq ok, len:',raw.length)
    const m=raw.match(/\{[\s\S]*\}/)
    if(!m)return res.status(500).json({error:'Parse failed',raw:raw.substring(0,300)})
    res.json(JSON.parse(m[0]))
  }catch(e){
    console.error('ERR:',e.message)
    res.status(500).json({error:e.response?.data?.error?.message||e.message})
  }
})

app.get('/',(_,res)=>res.sendFile(__dirname+'/ui.html'))
app.listen(4000,()=>console.log('Running at http://localhost:4000 | Key:',GROQ_KEY?'SET':'NOT SET'))
