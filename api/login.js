// Demo manager login (documented in README/UI). Not real authentication.
export default function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'POST only'});
 const {email,password}=req.body||{};
 if(email==='manager@orderhub.demo'&&password==='demo1234')return res.status(200).json({ok:true,role:'manager',demo:true});
 return res.status(401).json({ok:false,error:'Invalid demo credentials'});
}
