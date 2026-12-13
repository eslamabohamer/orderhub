// Bill calculator API: POST {lines:[{price,qty}],type:'dine-in'|'takeaway',promoPct}
export default function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'POST only'});
 const {lines=[],type='takeaway',promoPct=0}=req.body||{};
 if(!Array.isArray(lines)||lines.some(l=>!(l.price>=0)||!(l.qty>=1)))return res.status(400).json({error:'Invalid lines'});
 const r2=n=>Math.round(n*100)/100;
 const subtotal=r2(lines.reduce((s,l)=>s+l.price*l.qty,0));
 const discount=r2(subtotal*Math.min(50,Math.max(0,promoPct))/100);
 const service=type==='dine-in'?r2((subtotal-discount)*0.12):0;
 const tax=r2((subtotal-discount+service)*0.14);
 res.status(200).json({demo:true,subtotal,discount,service,tax,total:r2(subtotal-discount+service+tax)});
}
