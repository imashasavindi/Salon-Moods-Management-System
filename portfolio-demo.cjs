const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const readline = require('node:readline');
const { Writable } = require('node:stream');
const { randomBytes } = require('node:crypto');
const root = __dirname;
let muted = false;
const output = new Writable({write(chunk, _, cb) {
  if (!muted) process.stdout.write(chunk);
  cb();
}});
const rl = readline.createInterface({input:process.stdin,output,terminal:process.stdin.isTTY});
const ask = (prompt, secret=false) => new Promise(resolve => {
  if (secret) {process.stdout.write(prompt); muted=true; rl.question('', answer => { muted=false; process.stdout.write('\n'); resolve(answer); });}
  else rl.question(prompt,resolve);
});
const children=[];
function stop() { for(const child of children) child.kill(); }
process.on('SIGINT',()=>{stop();process.exit(0);});
process.on('SIGTERM',()=>{stop();process.exit(0);});

async function main(){
  console.log('Salon Moods — local portfolio demonstration');
  console.log('Only synthetic data will be used; a new database is created. No existing database is deleted.');
  const needed=['backend','frontend'].filter(dir=>!fs.existsSync(path.join(root,dir,'node_modules',dir==='backend'?'mysql2/package.json':'vite/bin/vite.js')));
  if(needed.length){
    const answer=await ask('Dependencies need installation (internet/data required). Continue? [y/N]: ');
    if(answer.trim().toLowerCase()!=='y'){rl.close();return;}
    for(const dir of needed){
      const r=spawnSync('npm ci --prefix '+dir,{cwd:root,shell:true,stdio:'inherit'});
      if(r.status!==0)throw Error('npm installation failed for '+dir);
    }
  }
  const portText=(await ask('Local MySQL port [3307]: ')).trim()||'3307';
  const port=Number(portText);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid MySQL port.');
  const user=(await ask('MySQL username [root]: ')).trim()||'root';
  const password=await ask('MySQL password (hidden): ',true);
  rl.close();
  const mysql=require('./backend/node_modules/mysql2/promise');
  const bcrypt=require('./backend/node_modules/bcryptjs');
  const dbName='salon_moods_portfolio_'+randomBytes(5).toString('hex');
  const adminPassword=randomBytes(12).toString('hex');
  const userPassword=randomBytes(12).toString('hex');
  const adminHash=await bcrypt.hash(adminPassword,10);
  const userHash=await bcrypt.hash(userPassword,10);
  const conn=await mysql.createConnection({host:'127.0.0.1',port,user,password,multipleStatements:true});
  try{
    await conn.query('CREATE DATABASE '+dbName+' CHARACTER SET utf8mb4');
    await conn.query('USE '+dbName);
    let schema=fs.readFileSync(path.join(root,'database/schema.sql'),'utf8').replace(/CREATE DATABASE IF NOT EXISTS salon_moods_portfolio;/i,'').replace(/USE salon_moods_portfolio;/i,'');
    await conn.query(schema);
    await conn.query('INSERT INTO users (id,name,email,password_hash,role,status) VALUES ?',[[
      [1,'Demo Admin','admin@example.test',adminHash,'admin','active'],
      [2,'Demo Client A','client-a@example.test',userHash,'customer','active'],
      [3,'Demo Client B','client-b@example.test',userHash,'customer','active'],
      [4,'Demo Client C','client-c@example.test',userHash,'customer','active'],
      [5,'Demo Client D','client-d@example.test',userHash,'customer','active']
    ]]);
    let seed=fs.readFileSync(path.join(root,'database/seed.sql'),'utf8').replace(/USE salon_moods_portfolio;/i,'');
    await conn.query(seed);
    await conn.query('INSERT INTO staff (id,name,email,password_hash,role,status,specialization,category_id) VALUES ?',[[
      [1,'Demo Stylist A','stylist-a@example.test',userHash,'stylist','active','Hair styling',1],
      [2,'Demo Stylist B','stylist-b@example.test',userHash,'stylist','active','Hair coloring',2],
      [3,'Demo Stylist C','stylist-c@example.test',userHash,'stylist','active','Bridal styling',4]
    ]]);
    const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
    const hours=[];
    for(let id=1;id<=3;id++) for(const day of days) hours.push([id,day,'09:00:00','18:00:00',0]);
    await conn.query('INSERT INTO staff_working_hours (staff_id,day_of_week,start_time,end_time,is_day_off) VALUES ?',[hours]);
    const schedule=[
      [2,1,2,0,'09:00:00','10:00:00','completed'],
      [3,2,3,0,'10:00:00','12:00:00','confirmed'],
      [4,3,6,0,'13:00:00','16:00:00','pending'],
      [5,1,1,0,'14:00:00','14:30:00','confirmed'],
      [2,2,4,1,'10:00:00','11:30:00','confirmed'],
      [3,3,6,2,'13:00:00','16:00:00','pending'],
      [4,1,2,-1,'09:00:00','10:00:00','completed'],
      [5,2,5,-2,'10:00:00','13:00:00','completed'],
      [2,3,6,-3,'13:00:00','16:00:00','completed'],
      [3,1,1,-4,'11:00:00','11:30:00','cancelled']
    ];
    for(const [customer,stylist,service,offset,start,end,status] of schedule)
      await conn.execute('INSERT INTO appointments (customer_id,stylist_id,service_id,appointment_date,start_time,end_time,status) VALUES (?,?,?,DATE_ADD(CURDATE(),INTERVAL ? DAY),?,?,?)',[customer,stylist,service,offset,start,end,status]);
  }finally{await conn.end();}
  const env={...process.env,DB_HOST:'127.0.0.1',DB_PORT:String(port),DB_USER:user,DB_PASSWORD:password,DB_NAME:dbName,JWT_SECRET:randomBytes(32).toString('hex'),HOST:'127.0.0.1',PORT:'5000'};
  console.log('\nDemo database: '+dbName);
  console.log('Open http://localhost:3000/login after both servers are ready.');
  console.log('Local demo admin: admin@example.test');
  console.log('Local demo password: '+adminPassword);
  console.log('Keep this window open. Press Ctrl+C when finished. Do not include this window in portfolio screenshots.\n');
  children.push(spawn(process.execPath,['src/server.js'],{cwd:path.join(root,'backend'),env,stdio:'inherit'}));
  children.push(spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--strictPort'],{cwd:path.join(root,'frontend'),stdio:'inherit'}));
  for(const p of children) {p.on('error',err=>{console.error(err.message);stop();process.exitCode=1;});p.on('exit',code=>{if(code){console.error('A server stopped with exit code '+code);stop();process.exitCode=1;}});}
}
main().catch(err=>{muted=false;rl.close(); console.error('Setup failed: '+err.message);stop();process.exitCode=1;});
