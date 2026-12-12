const {chromium}=require('playwright');const path=require('path');
const B='file://'+path.resolve(__dirname,'../build')+'/';const O=path.resolve(__dirname,'../print');const L=path.resolve(__dirname,'../logo');
(async()=>{const b=await chromium.launch();
 const p=await b.newPage({deviceScaleFactor:2});
 await p.goto(B+'flyers.html',{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
 await p.pdf({path:O+'/flyers-all-8.5x11.pdf',width:'8.5in',height:'11in',printBackground:true});
 const names=['life-insurance-month','six-steps','tax-diversification','child-big-dreams','financial-gift','old-401k','mortgage-protection','living-benefits'];
 for(let i=0;i<8;i++){await p.locator('#p'+(i+1)).screenshot({path:O+`/flyer-${i+1}-${names[i]}.png`});}
 await p.goto(B+'tickets.html?start=1&count=100',{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
 await p.pdf({path:O+'/raffle-tickets-0001-0100.pdf',width:'8.5in',height:'11in',printBackground:true});
 await p.locator('.sheet').first().screenshot({path:O+'/raffle-tickets-sheet1.png'});
 await p.goto(B+'card.html',{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
 await p.pdf({path:O+'/business-card-3.5x2.pdf',width:'3.5in',height:'2in',printBackground:true});
 const p3=await b.newPage({deviceScaleFactor:4});await p3.goto(B+'card.html',{waitUntil:'networkidle'});await p3.evaluate(()=>document.fonts.ready);
 await p3.locator('.front').screenshot({path:O+'/business-card-front.png'});await p3.locator('.back').screenshot({path:O+'/business-card-back.png'});
 const p2=await b.newPage({deviceScaleFactor:3});await p2.goto(B+'logo.html',{waitUntil:'networkidle'});await p2.evaluate(()=>document.fonts.ready);
 for(const id of ['horizontal','stacked']) await p2.locator('#'+id).screenshot({path:L+`/logo-${id}.png`,omitBackground:true});
 for(const id of ['horizontal-reversed','stacked-reversed','avatar']) await p2.locator('#'+id).screenshot({path:L+`/logo-${id}.png`});
 await b.close();console.log('done')})();
