// Demo sales summary shape for integrations.
export default function handler(req,res){res.status(200).json({demo:true,note:'Live reports are computed in the browser from localStorage demo orders.',fields:['revenue','orders','avgTicket','topItems','salesByDay']});}
