import 'server-only';
import type { Question, Attempt } from './types';
const url=process.env.NEON_DATA_API_URL;
// Neon Data API requires a short-lived JWT even for anonymous access. Derive the
// Managed Better Auth URL from the Data API URL so Roadwise only needs one env var.
function authBase(){
 const parsed=new URL(url!);
 const host=parsed.hostname.replace('.apirest.','.neonauth.');
 const database=parsed.pathname.replace(/\/rest\/v1\/?$/,'');
 return `${parsed.protocol}//${host}${database}/auth`;
}
let anonymous:{token:string;expiresAt:number}|null=null;
let pending:Promise<string>|null=null;
async function anonymousToken(){
 if(anonymous && Date.now()<anonymous.expiresAt)return anonymous.token;
 if(pending)return pending;
 pending=(async()=>{
  const response=await fetch(`${authBase()}/token/anonymous`,{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error('The database is temporarily unavailable. Please try again.');
  const data=await response.json() as {token?:string;expires_at?:number};
  if(!data.token)throw new Error('The database is temporarily unavailable. Please try again.');
  const exp=data.expires_at??0;
  anonymous={token:data.token,expiresAt:(exp>1e12?exp:exp*1000)-60000};
  return data.token;
 })();
 try{return await pending;}finally{pending=null;}
}
export async function rest<T>(path:string, init:RequestInit={}, session?:string):Promise<T> {
 if (!url) throw new Error('The database is not configured.');
 const headers:Record<string,string>={Authorization:`Bearer ${await anonymousToken()}`,'Content-Type':'application/json',Prefer:'return=representation'};
 if(session)headers['x-roadwise-session']=session;
 const r=await fetch(`${url.replace(/\/$/,'')}/${path}`,{...init,headers,cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok){console.error('Roadwise database request failed',r.status,path.split('?')[0]);throw new Error('The database is temporarily unavailable. Please try again.');}
 return r.json();
}
export const bank=()=>rest<Question[]>('roadwise_questions?select=*&order=id');
export const attempts=(session:string)=>rest<Attempt[]>('roadwise_attempts?select=id,mode,status,question_ids,answers,score,total,started_at,completed_at,duration_seconds&order=started_at.desc&limit=100',{},session);
export const getAttempt=async(id:string,session:string)=>(await rest<Attempt[]>(`roadwise_attempts?id=eq.${id}&select=id,mode,status,question_ids,answers,score,total,started_at,completed_at,duration_seconds`,{},session))[0];
