export function gameContinuity(db) {
 db.exec('CREATE TABLE IF NOT EXISTS game_resume (player TEXT NOT NULL, game TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(player, game))');
 const write=db.prepare('INSERT OR REPLACE INTO game_resume VALUES (?, ?, ?, ?)');
 const read=db.prepare('SELECT data FROM game_resume WHERE player=? AND game=? AND updated>?');
 const remove=db.prepare('DELETE FROM game_resume WHERE player=? AND game=?');
 const prune=db.prepare('DELETE FROM game_resume WHERE updated<?');
 const lifetime=15*60*1000;let lastPrune=0;
 return {
  restore(user,game){
   if(!user?.id)return null;
   const row=read.get(user.id,game,Date.now()-lifetime);
   try{return row?JSON.parse(row.data):null}catch{return null}
  },
  checkpoint(player,room){
   if(!player.user?.id)return;
   const now=Date.now();
   write.run(player.user.id,room.game,JSON.stringify({pos:player.pos,health:player.health,score:player.score,number:room.number}),now);
   if(now-lastPrune>60000){prune.run(now-lifetime);lastPrune=now}
  },
  leave(user,game){if(user?.id)remove.run(user.id,game)}
 };
}
