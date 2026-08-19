import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const corsHeaders={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type' };
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
serve(async req=>{ if(req.method==='OPTIONS') return new Response(null,{headers:corsHeaders}); try {
 const token=req.headers.get('authorization')?.replace('Bearer ',''); if(!token) return reply({error:'Authentication required'},401);
 const url=Deno.env.get('SUPABASE_URL')??'', anon=Deno.env.get('SUPABASE_ANON_KEY')??'';
 const auth=createClient(url,anon); const {data:{user},error}=await auth.auth.getUser(token); if(error||!user) return reply({error:'Invalid token'},401);
 const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'');
 const {data:cycle}=await db.rpc('ensure_daily_cycle').single(); if(!cycle) return reply({error:'Daily cycle unavailable'},500);
 let {data:profile}=await db.from('profiles').select('*').eq('user_id',user.id).single();
 if(!profile){ const {data:p}=await db.from('profiles').insert({user_id:user.id,display_name:user.email?.split('@')[0]||'User'}).select().single(); profile=p; }
 const {data:assignments}=await db.from('daily_challenge_assignments').select('challenge_id').eq('cycle_id',cycle.id);
 const ids=(assignments??[]).map(x=>x.challenge_id);
 const {data:done}=await db.from('user_challenge_attempts').select('challenge_id').eq('user_id',user.id).eq('cycle_id',cycle.id).eq('status','completed');
 const {data:achievements}=await db.from('user_achievements').select('achievement_id,unlocked_at,achievements(id,name,description,icon)').eq('user_id',user.id).order('unlocked_at',{ascending:false}).limit(6);
 const totalXP=profile?.total_xp??0, level=profile?.level??0, base=level*1000;
 return reply({ todaysProgress:{completed:(done??[]).length,total:ids.length,percentage:ids.length?Math.round((done??[]).length/ids.length*100):0}, level:{current:level,xpProgress:totalXP-base,xpNeeded:1000,xpProgressPercentage:Math.min(100,Math.round((totalXP-base)/1000*100)),totalXP}, streak:{current:profile?.current_streak??0,best:profile?.best_streak??0}, totalChallengesCompleted:profile?.challenges_completed??0, cycle:{number:cycle.cycle_number,expiresAt:cycle.expires_at}, achievements:(achievements??[]).map((a:any)=>({...a.achievements,unlockedAt:a.unlocked_at})) });
 } catch(e){ console.error(e); return reply({error:'Internal server error'},500); }});
