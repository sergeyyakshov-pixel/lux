const modal = document.querySelector('dialog');
document.querySelectorAll('.tile[href^="#detail"]').forEach(link=>{
  link.onclick = event=>{
    event.preventDefault();
    for(const block of modal.querySelectorAll('div')) block.hidden='#'+block.id!==link.hash;
    modal.showModal();
  };
});
modal.onclick=e=>{if(e.target===modal || e.target.closest('button')) modal.close()};
const plan=document.querySelector('.plan');
const descriptions=['Здесь работают основатели и администраторы LUX.','Дома в два и три этажа для жителей города.','Небольшой городской рынок для торговли.','С одного магазина началась история LUX.'];
document.querySelectorAll('.places button').forEach((btn,i)=>{
  const pin=document.createElement('button');
  pin.className='pin';
  pin.style.left=[48,16,75,87][i]+'%';
  pin.style.top=[18,35,32,66][i]+'%';
  pin.setAttribute('aria-label',btn.textContent);
  plan.append(pin);
  pin.onclick=btn.onclick=()=>{
    document.querySelectorAll('#map button').forEach(b=>b.setAttribute('aria-pressed',b===pin||b===btn));
    plan.querySelector('output').innerHTML='<b>'+btn.textContent+'</b>'+descriptions[i];
  };
  if(!i)btn.click();
});
