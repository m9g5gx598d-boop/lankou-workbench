'use strict';

const animal = document.querySelector('#animal');
const image = animal.querySelector('img');
const label = animal.querySelector('span');
const bubble = document.querySelector('#bubble');
const menu = document.querySelector('#menu');
let state;
let reacting;
let noticeTimer;
let currentNotice;
let showBubble;

function draw() {
  if (!state) return;
  image.src='assets/ZodiacPet-'+state.animal+(reacting ? '-happy' : '-idle')+'.png';
  animal.style.setProperty('--pet-size',state.size+'px');
  label.textContent=state.name;
  bubble.textContent=currentNotice ? currentNotice.title+' · '+currentNotice.summary : state.bubbleText;
  bubble.hidden=!(showBubble && bubble.textContent);
}

function pat() {
  clearTimeout(reacting);
  reacting=setTimeout(()=>{reacting=undefined;draw();},950);
  draw();
}

function notice(show) {
  if (!show) return;
  clearTimeout(noticeTimer);
  currentNotice=show;
  noticeTimer=setTimeout(()=>{currentNotice=undefined;draw();},12000);
  pat();
}

window.workbenchPet.listen(next=>{
  if (!state || state.bubble !== next.bubble) showBubble=next.bubble;
  if (next.notice?.id !== state?.notice?.id) notice(next.notice);
  state=next;
  draw();
});
animal.onclick=pat;
animal.ondblclick=()=>window.workbenchPet.act('wake');
animal.oncontextmenu=event=>{event.preventDefault();menu.hidden=false;menu.firstElementChild.focus();};
menu.onclick=event=>{
  const {action}=event.target.dataset;
  if (!action) return;
  menu.hidden=true;
  if (action==='pat') pat();
  else if (action==='recent') notice(state?.notice);
  else if (action==='bubble') {showBubble=!showBubble;draw();}
  else window.workbenchPet.act(action);
};
document.onkeydown=event=>{if(event.key==='Escape') {menu.hidden=true;animal.focus();}};
