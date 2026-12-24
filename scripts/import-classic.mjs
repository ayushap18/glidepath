// Convert a trusted, complete snapshot of the old public leaderboard to seed
// SQL. Apply once to a fresh D1 database before switching traffic.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const board=JSON.parse(readFileSync(process.argv[2],'utf8'));
const day='2026-12-24';
assert.equal(board.contest,day+'@v1');
assert.equal(board.rows.length,board.total);
const str=x=>"'"+x.replaceAll("'","''")+"'";
for(const [index,row] of board.rows.entries()){
 const {name,rank,score,me,...stats}=row;
 assert.equal(rank,index+1);
 assert.equal(stats.end,'Parked');
 assert(Number.isInteger(score)&&score>=0&&score<=1000&&stats.points===score);
 assert(/^[-a-zA-Z0-9_ ]{2,18}$/.test(name));
 // Stable sort for ties only. The old API does not provide actual landing times.
 const time=Date.parse(day+'T00:00:00+05:30')+rank;
 const data=JSON.stringify({...stats,legacy:true});
 console.log(`INSERT OR IGNORE INTO results(contest,player,callsign,score,data,ts) VALUES('legacy:${day}','classic:${rank}',${str(name)},${score},${str(data)},${time});`)
}
