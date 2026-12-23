// Narrow D1 interface for the no-install local server and integration tests.
export function makeDB(db){
 return {prepare(sql){
   let args=[];const stmt=db.prepare(sql);
   return {bind(...values){args=values;return this},first(){return stmt.get(...args)??null},all(){return {results:stmt.all(...args)}},run(){return {meta:{changes:stmt.run(...args).changes}}}};
 },batch(list){
   db.exec('BEGIN IMMEDIATE');
   try{const r=list.map(q=>q.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}
 }};
}
