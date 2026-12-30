import { context, fail, json } from './room.ts';
export { context, fail, json };
export const publicQuestion=(row:any,order:number,remaining:number)=>({question_id:row.id,question_order:order,question_text:row.question_text,option_a:row.option_a,option_b:row.option_b,option_c:row.option_c,option_d:row.option_d,difficulty:row.difficulty,theme:row.theme,server_time_remaining:remaining});
export const basePoints=(difficulty:string)=>difficulty==='chaotic'?700:difficulty==='ultra'?500:difficulty==='hyper'?350:difficulty==='hard'?250:difficulty==='medium'?150:100;
export const streakBonus=(streak:number)=>streak>=5?100:streak>=3?50:0;
export async function ownedSession(admin:any,id:string,userId:string){const {data,error}=await admin.from('quiz_sessions').select('*').eq('id',id).eq('user_id',userId).maybeSingle();if(error)throw error;return data;}
