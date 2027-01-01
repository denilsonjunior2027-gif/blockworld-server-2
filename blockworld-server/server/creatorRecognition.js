const REQUIRED_PLAYERS=1000;
const selectedCreators=new Set((process.env.BW_VERIFIED_CREATOR_IDS||'').split(',').map(x=>x.trim()).filter(Boolean));

export function verifiedCreator(state,id) {
 if(!id)return false;
 const visits=state.creatorVisits?.[id];
 return state.games.some(g=>g.owner===id&&g.status==='approved')&&
  (selectedCreators.has(id)||(Array.isArray(visits)&&visits.length>=REQUIRED_PLAYERS));
}

export function recordCreatorVisit(state,game,player,save) {
 if(!game?.owner||!player?.id||player.guest||player.id===game.owner)return;
 state.creatorVisits??={};
 const visits=state.creatorVisits[game.owner]??=[];
 if(visits.length>=REQUIRED_PLAYERS||visits.includes(player.id))return;
 visits.push(player.id);save();
}
