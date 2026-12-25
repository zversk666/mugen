import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
// Real SQLite schema and transaction semantics, with a minimal D1-shaped adapter.
// This is not a live Cloudflare integration test.
const sqlite=new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys=ON;');
sqlite.exec(readFileSync(new URL('../server/migrations/0001_accounts.sql',import.meta.url),'utf8'));
class Statement {
 constructor(sql,args=[]){this.sql=sql;this.args=args}
 bind(...args){return new Statement(this.sql,args)}
 run(){return {success:true,meta:sqlite.prepare(this.sql).run(...this.args)}}
 first(){return sqlite.prepare(this.sql).get(...this.args)??null}
 all(){return {success:true,results:sqlite.prepare(this.sql).all(...this.args)}}
}
const DB={
 prepare(sql){return new Statement(sql)},
 async batch(statements){
  sqlite.exec('BEGIN');try{
   const result=statements.map(s=>/^\s*SELECT/i.test(s.sql)?s.all():s.run());
   sqlite.exec('COMMIT');return result
  }catch(err){sqlite.exec('ROLLBACK');throw err}
 }
};
export {DB,sqlite};
