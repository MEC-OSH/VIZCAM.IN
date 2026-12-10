'use strict';
const puppeteer=require('puppeteer-core');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',
  headless:true,args:['--no-sandbox','--disable-dev-shm-usage']
 });
 try{
  for(const width of [360,393,768,1440]){
   const page=await browser.newPage();
   await page.setViewport({width,height:830,deviceScaleFactor:1});
   await page.setRequestInterception(true);
   page.on('request',req=>{
    if(/^https?:\/\//i.test(req.url()))req.abort();
    else req.continue();
   });
   await page.goto(pathToFileURL(path.resolve('index.html')).href,{waitUntil:'domcontentloaded',timeout:25000});
   const result=await page.evaluate(()=>{
    const inner=document.querySelector('.announcement-inner');
    const item=document.querySelector('.topbar-camera-status');
    const dot=document.querySelector('.topbar-camera-dot');
    if(!inner||!item||!dot)return{error:'Top bar camera or dot missing'};
    const b=inner.getBoundingClientRect(),a=item.getBoundingClientRect();
    return{
      outer:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},
      camera:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},
      computedDisplay:getComputedStyle(item).display,
      dotAnimation:getComputedStyle(dot).animationName,
      headerContainsCamera:Boolean(document.querySelector('.site-header .brand-rec, .site-header .topbar-camera-status')),
      horizontallyOverflows:document.documentElement.scrollWidth>window.innerWidth+2
    };
   });
   if(result.error)throw Error(width+': '+result.error);
   if(result.computedDisplay==='none'||result.headerContainsCamera||result.horizontallyOverflows
      ||Math.abs(result.outer.right-result.camera.right)>2
      ||result.camera.left<result.outer.left
      ||result.camera.top<result.outer.top-2||result.camera.bottom>result.outer.bottom+2)
    throw Error(width+': indicator not pinned to far-right announcement area: '+JSON.stringify(result));
   if(result.dotAnimation==='none')throw Error(width+': flashing dot animation missing');
   console.log('PASS '+width+'px: camera at far right of blue strip; no logo badge; no page overflow. '+JSON.stringify(result.camera));
   await page.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err.stack||err);process.exitCode=1});
