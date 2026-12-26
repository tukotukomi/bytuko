// All the words in the game, in English, Spanish and Simplified Chinese.
const T = {
  en: {
    lang: 'English', go: 'Surf', again: 'Surf again', galaxy: 'Milky Shallows', best: 'Best', ly: 'ly',
    steer: 'Slide your thumb to steer', keys: 'Arrow keys or A and D to steer', flick: 'Flick up to warp!', flickKey: 'Press space to warp!',
    quests: 'Daily Quests', power: 'Next Power-Up', ready: 'Ready', magnet: 'Star magnet', shield: 'Bump shield', glow: 'Head start',
    paused: 'Paused', resume: 'Keep surfing', quit: 'End run', sound: 'Sound', close: 'Almost There!', arrived: 'Galaxy Reached!',
    closeP: 'Fill the energy bar to reach the next galaxy.', arrivedP: 'You made the jump. The next galaxy is still being made!',
    need: '{n} ly to go', bump: 'Too big!', rock: 'Bump!', eaten: 'Swallowed!', shielded: 'Shielded!', full: 'Warp ready!', chain: '{n} in a row!', spin: 'Spin ×{n}', got1: 'Striped planets ready!', got2: 'Ringed planets ready!', done: 'Quest done!', slope: 'Slope Level {n}', grow: 'Grow', grown: 'Slope upgraded!', maxed: 'Fully grown', up2: 'Next: longer slope, striped planets', up3: 'Next: longer slope, more energy', up4: 'Next: longer slope, ringed planets', up5: 'Next: longest slope, more planets',
    q_yellow: 'Collect {n} gold pickups', q_pink: 'Collect {n} pink pickups', q_blue: 'Collect {n} blue pickups', q_planet: 'Collect {n} planets', q_big: 'Collect {n} ringed planets', q_spin: 'Do {n} full spins', q_clean: 'Finish a run without a bump', q_chain: 'Collect {n} of one color in a row', q_warp: 'Reach the next galaxy', q_far: 'Warp {n} ly in total'
  },
  es: {
    lang: 'Español', go: 'Surfear', again: 'Otra vez', galaxy: 'Bajíos Lácteos', best: 'Récord', ly: 'al',
    steer: 'Desliza el pulgar para girar', keys: 'Flechas o A y D para girar', flick: '¡Desliza hacia arriba para saltar!', flickKey: '¡Pulsa espacio para saltar!',
    quests: 'Misiones Diarias', power: 'Próxima Mejora', ready: 'Lista', magnet: 'Imán de estrellas', shield: 'Escudo', glow: 'Ventaja inicial',
    paused: 'En Pausa', resume: 'Seguir', quit: 'Terminar', sound: 'Sonido', close: '¡Casi!', arrived: '¡Llegaste a la Galaxia!',
    closeP: 'Llena la barra de energía para llegar a la próxima galaxia.', arrivedP: 'Lo lograste. ¡La próxima galaxia todavía se está creando!',
    need: 'Faltan {n} al', bump: '¡Muy grande!', rock: '¡Choque!', eaten: '¡Te tragó!', shielded: '¡Protegido!', full: '¡Salto listo!', chain: '¡{n} seguidas!', spin: 'Giro ×{n}', got1: '¡Planetas de rayas listos!', got2: '¡Planetas con anillos listos!', done: '¡Misión cumplida!', slope: 'Pendiente Nivel {n}', grow: 'Ampliar', grown: '¡Pendiente ampliada!', maxed: 'Nivel máximo', up2: 'Próximo: más larga, planetas de rayas', up3: 'Próximo: más larga, más energía', up4: 'Próximo: más larga, planetas con anillos', up5: 'Próximo: la más larga, más planetas',
    q_yellow: 'Recoge {n} objetos dorados', q_pink: 'Recoge {n} objetos rosas', q_blue: 'Recoge {n} objetos azules', q_planet: 'Recoge {n} planetas', q_big: 'Recoge {n} planetas con anillos', q_spin: 'Haz {n} giros completos', q_clean: 'Termina sin chocar', q_chain: 'Recoge {n} seguidas del mismo color', q_warp: 'Llega a la próxima galaxia', q_far: 'Salta {n} al en total'
  },
  zh: {
    lang: '中文', go: '出发', again: '再来一次', galaxy: '银河浅滩', best: '最佳', ly: '光年',
    steer: '滑动拇指来转向', keys: '用方向键或 A、D 转向', flick: '向上快划,开始跃迁!', flickKey: '按空格键跃迁!',
    quests: '每日任务', power: '下一个强化', ready: '已就绪', magnet: '星星磁铁', shield: '防撞护盾', glow: '能量先机',
    paused: '已暂停', resume: '继续', quit: '结束本局', sound: '声音', close: '就差一点!', arrived: '抵达新星系!',
    closeP: '把能量条装满,就能到达下一个星系。', arrivedP: '跃迁成功!下一个星系还在制作中。',
    need: '还差 {n} 光年', bump: '太大了!', rock: '撞到了!', eaten: '被吞掉了!', shielded: '护盾挡住了!', full: '可以跃迁了!', chain: '连续 {n} 个!', spin: '旋转 ×{n}', got1: '可以收集条纹行星了!', got2: '可以收集光环行星了!', done: '任务完成!', slope: '星坡 {n} 级', grow: '升级', grown: '星坡升级了!', maxed: '已满级', up2: '下一级:更长,出现条纹行星', up3: '下一级:更长,更多能量', up4: '下一级:更长,出现光环行星', up5: '下一级:最长,更多行星',
    q_yellow: '收集 {n} 个金色物品', q_pink: '收集 {n} 个粉色物品', q_blue: '收集 {n} 个蓝色物品', q_planet: '收集 {n} 颗行星', q_big: '收集 {n} 颗光环行星', q_spin: '完成 {n} 次整圈旋转', q_clean: '全程不碰撞', q_chain: '连续收集 {n} 个同色物品', q_warp: '到达下一个星系', q_far: '累计跃迁 {n} 光年'
  }
};
const KEYS = Object.keys(T);
let cur = localStorage.getItem('cs-lang') || KEYS.find(k => (navigator.language || 'en').toLowerCase().startsWith(k)) || 'en';
if (!T[cur]) cur = 'en';
export const t = (k, n) => (T[cur][k] ?? T.en[k] ?? k).replace('{n}', n ?? '');
export function apply() {
  document.documentElement.lang = cur === 'zh' ? 'zh-Hans' : cur;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-ta]').forEach(e => e.setAttribute('aria-label', t(e.dataset.ta)));
}
export function next() { cur = KEYS[(KEYS.indexOf(cur) + 1) % KEYS.length]; localStorage.setItem('cs-lang', cur); apply(); }
