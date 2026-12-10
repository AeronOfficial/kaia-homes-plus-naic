/** Public Project Finder proxy. Only allowlisted property details leave the server. */
const URL_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
const ID_PATTERN = /^[a-f0-9]{24}$/;
const SESSION_PATTERN = /^[a-f0-9]{32}$/;
const PHOTO_PATTERN = /^https:\/\/drive\.google\.com\/thumbnail\?id=[A-Za-z0-9_-]{10,150}&sz=w960$/;
const safeText = (v, max = 250) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const safeNumber = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e12 ? v : null;
const safeViews = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
function publicProject(p) {
  if (!p || !ID_PATTERN.test(p.id || '') || !safeText(p.name)) return null;
  const clean = {id:p.id,name:safeText(p.name),city:safeText(p.city),address:safeText(p.address),developer:safeText(p.developer),status:safeText(p.status),type:safeText(p.type),houseType:safeText(p.houseType),financing:safeText(p.financing),amenities:safeText(p.amenities,1000),photos:Array.isArray(p.photos)?[...new Set(p.photos.filter(u=>typeof u==='string'&&PHOTO_PATTERN.test(u)))].slice(0,24):[],views:safeViews(p.views)};
  for (const k of ['minTCP','maxTCP','monthlyDP','dpTerm','monthlyMA','maTerm','requiredIncome','reservationFee']) clean[k]=safeNumber(p[k]);
  return clean;
}
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  if (!['GET','POST'].includes(req.method)) {res.setHeader('Allow','GET, POST');return res.status(405).json({ok:false,error:'Method not allowed'});}
  const url=process.env.KAIA_APPS_SCRIPT_URL, secret=process.env.KAIA_API_SECRET;
  if (!URL_PATTERN.test(url||'')||!/^[a-f0-9]{64}$/.test(secret||''))return res.status(503).json({ok:false,error:'Project Finder is not configured.'});
  let payload={action:'listProjects',secret};
  if(req.method==='POST'){
    if(Number(req.headers['content-length']||0)>1024)return res.status(413).json({ok:false,error:'Request too large'});
    let data=req.body;try{if(typeof data==='string')data=JSON.parse(data);}catch(_){return res.status(400).json({ok:false,error:'Invalid request'});}
    if(!data||typeof data.id!=='string'||typeof data.session!=='string'||!ID_PATTERN.test(data.id)||!SESSION_PATTERN.test(data.session))return res.status(400).json({ok:false,error:'Invalid view event'});
    payload={action:'recordProjectView',secret,id:data.id,session:data.session};
  }
  try{
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),redirect:'follow',signal:AbortSignal.timeout(20000)});
    if(!response.ok||!(response.headers.get('content-type')||'').includes('json'))throw Error('Invalid project service response');
    const data=await response.json();if(!data||data.ok!==true)throw Error('Project service rejected request');
    if(req.method==='POST')return res.status(200).json({ok:true,counted:data.counted===true,views:safeViews(data.views)});
    if(!Array.isArray(data.projects)||data.projects.length>5000)throw Error('Invalid listing response');
    const projects=data.projects.map(publicProject).filter(Boolean);
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=60, stale-while-revalidate=120');
    return res.status(200).json({ok:true,projects});
  }catch(_){return res.status(502).json({ok:false,error:'Project listings temporarily unavailable. Please try again.'});}
};
