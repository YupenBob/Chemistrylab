const state = {
  data: null,
  selected: null,
  ionType: 'neutral',
  charge: 0,
  colorMode: 'group'
};

const capacities = [2, 8, 18, 32, 32, 18, 8];

const qs = sel => document.querySelector(sel);
const qsa = sel => Array.from(document.querySelectorAll(sel));

async function init(){
  showLoader(true);
  try{
    const localRes = await fetch('./data/PeriodicTableJSON.json');
    let json;
    if(localRes.ok){
      json = await localRes.json();
    }else{
      const remoteRes = await fetch('https://raw.githubusercontent.com/Bowserinator/Periodic-Table-JSON/master/PeriodicTableJSON.json');
      json = await remoteRes.json();
    }
    state.data = json.elements;
    buildGrid(state.data);
    bindControls();
    showLoader(false);
    showToast('化学数据加载完成');
    const he = state.data.find(e => e.symbol === 'He');
    if(he) selectElement(he);
  }catch(err){
    showLoader(false);
    showToast('数据加载失败', true);
    console.error(err);
  }
}

function showLoader(on){
  qs('#loader').classList.toggle('hidden', !on);
}
function showToast(msg, danger=false){
  const el = qs('#toast');
  el.textContent = msg;
  el.style.background = danger
    ? 'linear-gradient(135deg, rgba(251,113,133,0.2), rgba(167,139,250,0.15))'
    : 'linear-gradient(135deg, rgba(52,211,153,0.15), rgba(110,231,255,0.15))';
  el.classList.remove('hidden');
  setTimeout(()=>el.classList.add('hidden'), 1800);
}

function buildGrid(elements){
  const grid = qs('#periodic-container');
  grid.innerHTML = '';
  elements.forEach(el=>{
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.style.gridColumn = el.xpos;
    tile.style.gridRow = el.ypos;
    tile.dataset.symbol = el.symbol;
    tile.dataset.number = el.number;
    tile.dataset.name = el.name;
    tile.dataset.block = el.block;
    const groupClass = `group-${normalizeCategory(el.category)}`;
    tile.classList.add(groupClass);
    const blockClass = blockClassName(el.block);
    tile.classList.add(`block-${el.block}`);
    tile.innerHTML = `
      <div class="atomic-number">${el.number}</div>
      <div class="symbol-big">${el.symbol}</div>
      <div class="cat ${blockClass}">${el.block}</div>
    `;
    tile.addEventListener('click', ()=>selectElement(el));
    grid.appendChild(tile);
  });
}

function normalizeCategory(c){
  if(!c) return 'unknown';
  return String(c).toLowerCase().replace(/\s+/g,'_').replace(/-/g,'_');
}

function blockClassName(block){
  if(block === 's') return 'cat-s';
  if(block === 'p') return 'cat-p';
  if(block === 'd') return 'cat-d';
  if(block === 'f') return 'cat-f';
  return '';
}

function bindControls(){
  qsa('.seg-btn[data-ion]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      qsa('.seg-btn[data-ion]').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      state.ionType = btn.dataset.ion;
      updateIonLabel();
      updateChargeVisibility();
      renderSelected();
      showToast('离子状态已更新');
    });
  });
  qsa('.seg-btn[data-color]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      qsa('.seg-btn[data-color]').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      state.colorMode = btn.dataset.color;
      document.body.classList.toggle('mode-group', state.colorMode === 'group');
      document.body.classList.toggle('mode-block', state.colorMode === 'block');
    });
  });
  const dec = qs('#chargeDec');
  const inc = qs('#chargeInc');
  const val = qs('#chargeValue');
  const setCharge = v=>{
    const clamped = Math.max(0, Math.min(5, Number(v)||0));
    state.charge = clamped;
    val.textContent = clamped;
    updateIonLabel();
    renderSelected();
  };
  dec.addEventListener('click', ()=> setCharge(state.charge - 1));
  inc.addEventListener('click', ()=> setCharge(state.charge + 1));
  const search = qs('#search');
  search.addEventListener('input', ()=>{
    const q = search.value.trim().toLowerCase();
    filterTiles(q);
  });
  updateChargeVisibility();
  document.body.classList.add('mode-group');
}

function filterTiles(q){
  qsa('.tile').forEach(tile=>{
    const name = tile.dataset.name.toLowerCase();
    const symbol = tile.dataset.symbol.toLowerCase();
    const match = !q || name.includes(q) || symbol.includes(q);
    tile.style.opacity = match ? '1' : '0.2';
    tile.style.filter = match ? 'none' : 'grayscale(0.8)';
  });
}

function selectElement(el){
  state.selected = el;
  qsa('.tile').forEach(t=>{
    t.classList.toggle('selected', t.dataset.symbol === el.symbol);
  });
  renderSelected();
}

function updateIonLabel(){
  const label = qs('#ionLabel');
  if(state.ionType === 'neutral' || state.charge === 0){
    label.textContent = '中性原子';
    return;
  }
  const sgn = state.ionType === 'cation' ? '+' : '-';
  label.textContent = `离子（${sgn}${state.charge}）`;
}

function updateChargeVisibility(){
  const group = qs('#chargeGroup');
  const show = state.ionType !== 'neutral';
  group.style.display = show ? 'flex' : 'none';
}

function renderSelected(){
  if(!state.selected) return;
  const el = state.selected;
  qs('#detailSymbol').textContent = el.symbol;
  qs('#detailName').textContent = el.name;
  qs('#detailNumber').textContent = `#${el.number}`;
  qs('#detailEC').textContent = el.electron_configuration || '未知';
  const nextShells = shellsForCurrentIon(el);
  renderParticleDiagram(nextShells);
  qs('#detailShells').textContent = nextShells.join('·');
  qs('#detailValence').textContent = nextShells.length ? nextShells[nextShells.length-1] : '—';
}

function shellsForCurrentIon(el){
  if(state.ionType === 'neutral' || state.charge === 0){
    return el.shells.slice();
  }
  const electrons = state.ionType === 'cation'
    ? Math.max(0, el.number - state.charge)
    : el.number + state.charge;
  return fillShells(electrons);
}

function fillShells(e){
  const out = [];
  for(let i=0;i<capacities.length;i++){
    const cap = capacities[i];
    const use = Math.min(cap, e);
    if(use>0) out.push(use);
    e -= use;
    if(e<=0) break;
  }
  if(e>0) out.push(e);
  return out;
}

function renderParticleDiagram(shells){
  const svg = qs('#particleDiagram');
  if(!svg) return;
  while(svg.firstChild) svg.removeChild(svg.firstChild);
  const size = 600;
  const cx = size/2, cy = size/2;
  svg.appendChild(particleDefs());
  const nucleus = document.createElementNS('http://www.w3.org/2000/svg','circle');
  nucleus.setAttribute('cx', cx);
  nucleus.setAttribute('cy', cy);
  nucleus.setAttribute('r', 30);
  nucleus.setAttribute('fill', 'url(#pNucleus)');
  svg.appendChild(nucleus);
  const maxR = 250;
  const step = shells.length ? Math.min(84, Math.floor(maxR / shells.length)) : 0;
  for(let i=0;i<shells.length;i++){
    const r = 70 + i*step;
    const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
    ring.setAttribute('cx', cx);
    ring.setAttribute('cy', cy);
    ring.setAttribute('r', r);
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', 'url(#pRing)');
    ring.setAttribute('stroke-width', '1.6');
    ring.setAttribute('opacity', i === shells.length-1 ? '0.95' : '0.7');
    svg.appendChild(ring);
    const group = document.createElementNS('http://www.w3.org/2000/svg','g');
    group.setAttribute('transform', `translate(${cx},${cy})`);
    const rotor = document.createElementNS('http://www.w3.org/2000/svg','g');
    const anim = document.createElementNS('http://www.w3.org/2000/svg','animateTransform');
    anim.setAttribute('attributeName','transform');
    anim.setAttribute('type','rotate');
    anim.setAttribute('from','0 0 0');
    anim.setAttribute('to','360 0 0');
    anim.setAttribute('dur', `${Math.max(8, 14 + i*6)}s`);
    anim.setAttribute('repeatCount','indefinite');
    rotor.appendChild(anim);
    const count = shells[i] || 0;
    for(let k=0;k<count;k++){
      const ang = (2*Math.PI) * (k / count);
      const ex = Math.cos(ang) * r;
      const ey = Math.sin(ang) * r;
      const e = document.createElementNS('http://www.w3.org/2000/svg','circle');
      e.setAttribute('cx', ex);
      e.setAttribute('cy', ey);
      e.setAttribute('r', '5');
      e.setAttribute('fill', i === shells.length-1 ? 'url(#pElectronV)' : 'url(#pElectron)');
      e.setAttribute('stroke', 'rgba(255,255,255,0.25)');
      e.setAttribute('stroke-width', '0.6');
      rotor.appendChild(e);
    }
    group.appendChild(rotor);
    svg.appendChild(group);
  }
}
function particleDefs(){
  const d = document.createElementNS('http://www.w3.org/2000/svg','defs');
  const g1 = document.createElementNS('http://www.w3.org/2000/svg','radialGradient');
  g1.setAttribute('id','pNucleus');
  g1.innerHTML = `
    <stop offset="0%" stop-color="#a78bfa" stop-opacity="0.9"/>
    <stop offset="60%" stop-color="#6ee7ff" stop-opacity="0.7"/>
    <stop offset="100%" stop-color="#ffffff" stop-opacity="0.05"/>
  `;
  const g2 = document.createElementNS('http://www.w3.org/2000/svg','linearGradient');
  g2.setAttribute('id','pRing');
  g2.innerHTML = `
    <stop offset="0%" stop-color="rgba(110,231,255,0.75)"/>
    <stop offset="100%" stop-color="rgba(255,255,255,0.22)"/>
  `;
  const g3 = document.createElementNS('http://www.w3.org/2000/svg','radialGradient');
  g3.setAttribute('id','pElectron');
  g3.innerHTML = `
    <stop offset="0%" stop-color="#6ee7ff" stop-opacity="0.95"/>
    <stop offset="100%" stop-color="#6ee7ff" stop-opacity="0.45"/>
  `;
  const g4 = document.createElementNS('http://www.w3.org/2000/svg','radialGradient');
  g4.setAttribute('id','pElectronV');
  g4.innerHTML = `
    <stop offset="0%" stop-color="#a78bfa" stop-opacity="0.95"/>
    <stop offset="100%" stop-color="#a78bfa" stop-opacity="0.5"/>
  `;
  d.appendChild(g1);
  d.appendChild(g2);
  d.appendChild(g3);
  d.appendChild(g4);
  return d;
}

window.addEventListener('DOMContentLoaded', init);
