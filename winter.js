// Пиксельная ёлка и заснежённый город.
(() => {
  const ctx = document.getElementById('village').getContext('2d');
  function block(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x),Math.floor(y),w,h);
  }
  let seed = 2027;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function light(x,y,r,color) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7)+'00');
    block(x-r,y-r,r*2,r*2,g);
  }
  for(let i=0;i<100;i++) {
    const x=random()*190, y=random()*115;
    block(x,y,1,1,'#c8eaff99');
    if(i%10===0) {
      block(x-1,y,3,1,'#fff0c9');
      block(x,y-1,1,3,'#fff0c9');
    }
  }
  light(148,38,32,'#ffe8ac66');
  for(let i=-11;i<=11;i++) {
    const w=Math.round(Math.sqrt(130-i*i));
    block(148-w,38+i,2*w,1,'#fff2ca');
  }
  for(let x=7;x<182;x+=6) {
    const h=10+Math.floor(random()*35);
    block(x,119-h,7,h,'#255080');
    block(x,118-h,7,2,'#77a9df');
    for(let j=4;j<h;j+=4) block(x+2,119-h+j,2,2,random()<.4?'#ffc576':'#4874a6');
  }
  for(let i=0;i<14;i++) {
    const w=94-i*i*.45;
    block(96-w,116+i*2,Math.round(w*2),2,i<8?'#9ccbf6':'#5185be');
  }
  function house(x,y) {
    block(x-15,y-20,30,20,'#683e41');
    block(x+4,y-20,11,20,'#422f41');
    for(let j=0;j<5;j++) block(x-15,y-18+j*4,19,1,'#925344');
    block(x+8,y-33,5,14,'#823f42');
    block(x+7,y-34,7,2,'#e4f8ff');
    for(let i=0;i<8;i++){
      block(x-18+i*2,y-20-i*2,36-i*4,3,'#ae403e');
      block(x-18+i*2,y-22-i*2,36-i*4,2,'#ecfaff');
      block(x-14+i*2,y-19-i*2,20-i,2,'#904544');
    }
    for(const dx of [-10,6]){
      light(x+dx+3,y-10,11,'#ff933aaa');
      block(x+dx,y-14,6,8,'#ffdb78');
      block(x+dx+2,y-14,1,8,'#ac5935');
      block(x+dx,y-11,6,1,'#ac5935');
      block(x+dx-1,y-6,8,1,'#cfedff');
    }
  }
  house(31,122); house(160,120);
  block(90,108,12,22,'#5b3941');
  const colors=['#ff616d','#ffe790','#8ceaff'];
  for(let t=4;t>=0;t--){
    const w=14+t*7, top=25+t*13;
    for(let j=0;j<w;j+=2){
      const y=top+Math.floor(j*.95);
      block(94-j,y,j*2+4,6,'#0c4149');
      block(94-j,y,j+3,4,'#167066');
      block(94-j,y,4,3,'#bbecfc');
      block(94+j,y,4,3,'#75bfd8');
      if(j%6===0) block(97-j,y+2,5,2,'#65bdb0');
    }
    for(let x=-w+4;x<w;x++){
      const y=top+w-2-Math.round(x*x/(2*w));
      block(96+x,y,1,1,'#e7ad53');
      if((x+w)%8===4){
        const c=colors[Math.floor(random()*3)];
        light(96+x,y,7,c+'aa');
        block(95+x,y-1,3,3,c);
        block(96+x,y,1,1,'#fffdde');
      }
    }
  }
  light(96,22,22,'#ffb72bbb');
  for(let i=-8;i<=8;i++){
    const w=[8,6,4,3,2,1,1,0,0][Math.abs(i)];
    block(96-w,22+i,2*w+1,1,'#ffdf76');
  }
  block(95,20,3,5,'#fffddd');
  for(const [x,y,w,c] of [[62,132,14,'#e74753'],[78,136,10,'#e49b38'],[111,132,17,'#ae3252'],[104,138,10,'#2872ad']]){
    block(x,y-w,w,w,c);
    block(x-1,y-w,w+2,3,'#ffca68');
    block(x+w/2-1,y-w,2,w,'#ffebae');
    block(x+w/2-3,y-w-2,6,2,'#ffca68');
  }
})();
