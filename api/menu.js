// Demo menu API — fictional items/prices, no real business data.
const MENU=[{id:'kebab',name:'كباب بلدي مشوي',price:285,category:'مشويات'},{id:'kofta',name:'كفتة الحاتي',price:210,category:'مشويات'},{id:'pizza',name:'بيتزا سجق شرقي',price:230,category:'بيتزا وباستا'},{id:'kunafa',name:'كنافة نابلسية',price:95,category:'حلويات'}];
export default function handler(req,res){res.status(200).json({demo:true,currency:'EGP',items:MENU});}
