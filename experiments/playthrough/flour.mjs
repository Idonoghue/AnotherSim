// One month of the flour mill. The manager's numbers stay sealed; only the month's money is printed.
import fs from 'node:fs'; import c from 'node:crypto';
const o=JSON.parse(Buffer.from(fs.readFileSync('sealed/managers.txt','utf8'),'base64')).thorley,B=JSON.parse(fs.readFileSync('books.json','utf8'));
const u=c.createHash('sha256').update('flour'+B.t+o.skill).digest().readUInt32LE(0)/2**32,n=B.flour=(B.flour||0)+1;
let g=75*(.6+.8*o.skill)*(.75+.5*u)*(n<=2?.5:1);if(o.honest<.4)g*=.8;const net=Math.round(g*.9-10);B.cash+=net;(B.flourBooks??=[]).push([B.t,net]);fs.writeFileSync('books.json',JSON.stringify(B));fs.appendFileSync('dice.log',`flour mill, month ${n}: ${net} to us\n`);console.log('flour',net);
