import { isOwner } from '@/lib/auth';
import { attempts } from '@/lib/db';
import { session } from '@/lib/session';
export async function GET(){
 if(!(await isOwner()))return Response.json({error:'Sign in required'},{status:401});
 try {const id=await session();return Response.json(id?await attempts(id):[],{headers:{'Cache-Control':'private, no-store'}});}
 catch{return Response.json({error:'Could not load saved results. Please try again.'},{status:503});}
}
