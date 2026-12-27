// All the words in the game, in English, Spanish and Simplified Chinese.
const T = {
  en: {
    galaxy4: 'Frostlight Drift', ice: 'Ride up the icy walls and fly off the top!', got1_4: 'Penguin planets ready!', got2_4: 'Polar bear planets ready!', up2_4: 'Next: longer slope, penguin planets', up3_4: 'Next: longer slope, more energy', up4_4: 'Next: longer slope, polar bear planets', up5_4: 'Next: longest slope, more planets',
    'trick-left-360': 'Left 360', 'trick-right-360': 'Right 360', 'spin-hint': 'New trick! In the air, swipe left or right twice for an easy 360!', 'spin-keys': 'New trick! In the air, press left or right twice for an easy 360!', 'q_trick-left-360': 'Do {n} left 360s', 'q_trick-right-360': 'Do {n} right 360s',
    galaxy3: 'Embers of Io', lava: 'Ride the geysers and watch for falling lava!', got1_3: 'Pizza moons ready!', got2_3: 'Volcano planets ready!', up2_3: 'Next: longer slope, pizza moons', up3_3: 'Next: longer slope, more energy', up4_3: 'Next: longer slope, volcano planets', up5_3: 'Next: longest slope, more planets',
    'trick-front-flip': 'Front flip', 'trick-back-flip': 'Back flip', 'flip-hint': 'In the air, swipe up twice to front flip or down twice to back flip!', 'flip-keys': 'In the air, press up twice to front flip or down twice to back flip!', 'q_trick-front-flip': 'Do {n} front flips', 'q_trick-back-flip': 'Do {n} back flips', 'wipeout': 'Wipeout!',
    'trick-ollie-full': 'Full ollie!', 'trick-ollie-hint': 'Double tap to ollie. Hold the second tap to go higher!', 'trick-ollie-keys': 'Space to ollie. Hold it to go higher!', 'q_trick-ollie': 'Do {n} ollies',
    galaxy2: 'Coral Nebula', galaxyN: 'Galaxy {n}', prevG: 'Previous galaxy', nextG: 'Next galaxy', locked: 'Locked', unlock: 'Warp here from {n} to unlock', galaxies: 'Galaxies', onward: 'Surf {n}', openedP: '{n} is open. Ready to dive in?', jelly: 'Bounce on the jellies and ride the currents!', got1_2: 'Puffer planets ready!', got2_2: 'Turtle planets ready!', up2_2: 'Next: longer slope, puffer planets', up3_2: 'Next: longer slope, more energy', up4_2: 'Next: longer slope, turtle planets', up5_2: 'Next: longest slope, more planets',
    lang: 'English', go: 'Surf', again: 'Surf again', galaxy: 'Milky Shallows', best: 'Best', ly: 'ly',
    steer: 'Slide your thumb to steer', keys: 'Arrow keys or A and D to steer', flick: 'Flick up to warp!', flickKey: 'Press space to warp!',
    quests: 'Daily Quests', power: 'Next Power-Up', ready: 'Ready', magnet: 'Star magnet', shield: 'Bump shield', glow: 'Head start',
    paused: 'Paused', resume: 'Keep surfing', quit: 'End run', sound: 'Sound', close: 'Almost There!', arrived: 'Galaxy Reached!',
    closeP: 'Fill the energy bar to reach the next galaxy.', arrivedP: 'You made the jump. The next galaxy is still being made!',
    need: '{n} ly to go', bump: 'Too big!', rock: 'Bump!', eaten: 'Swallowed!', shielded: 'Shielded!', full: 'Warp ready!', chain: '{n} in a row!', spin: 'Spin ×{n}', got1: 'Striped planets ready!', got2: 'Ringed planets ready!', done: 'Quest done!', slope: 'Slope Level {n}', grow: 'Grow', grown: 'Slope upgraded!', maxed: 'Fully grown', up2: 'Next: longer slope, striped planets', up3: 'Next: longer slope, more energy', up4: 'Next: longer slope, ringed planets', up5: 'Next: longest slope, more planets',
    q_yellow: 'Collect {n} gold pickups', q_pink: 'Collect {n} pink pickups', q_blue: 'Collect {n} blue pickups', q_planet: 'Collect {n} planets', q_big: 'Collect {n} giant planets', q_spin: 'Do {n} full spins', q_clean: 'Finish a run without a bump', q_chain: 'Collect {n} of one color in a row', q_warp: 'Reach the next galaxy', q_far: 'Warp {n} ly in total'
  },
  es: {
    galaxy4: 'Deriva de Escarcha', ice: '¡Sube por las paredes de hielo y sal volando!', got1_4: '¡Planetas pingüino listos!', got2_4: '¡Planetas oso polar listos!', up2_4: 'Próximo: más larga, planetas pingüino', up3_4: 'Próximo: más larga, más energía', up4_4: 'Próximo: más larga, planetas oso polar', up5_4: 'Próximo: la más larga, más planetas',
    'trick-left-360': '360 a la izquierda', 'trick-right-360': '360 a la derecha', 'spin-hint': '¡Truco nuevo! En el aire, desliza dos veces a un lado para hacer un 360 fácil.', 'spin-keys': '¡Truco nuevo! En el aire, pulsa dos veces izquierda o derecha para hacer un 360 fácil.', 'q_trick-left-360': 'Haz {n} 360 a la izquierda', 'q_trick-right-360': 'Haz {n} 360 a la derecha',
    galaxy3: 'Brasas de Ío', lava: '¡Súbete a los géiseres y cuidado con la lava que cae!', got1_3: '¡Lunas pizza listas!', got2_3: '¡Planetas volcán listos!', up2_3: 'Próximo: más larga, lunas pizza', up3_3: 'Próximo: más larga, más energía', up4_3: 'Próximo: más larga, planetas volcán', up5_3: 'Próximo: la más larga, más planetas',
    'trick-front-flip': 'Mortal adelante', 'trick-back-flip': 'Mortal atrás', 'flip-hint': 'En el aire, desliza dos veces hacia arriba o hacia abajo para dar un mortal.', 'flip-keys': 'En el aire, pulsa dos veces arriba o abajo para dar un mortal.', 'q_trick-front-flip': 'Haz {n} mortales adelante', 'q_trick-back-flip': 'Haz {n} mortales atrás', 'wipeout': '¡Qué golpe!',
    'trick-ollie-full': '¡Ollie total!', 'trick-ollie-hint': 'Toca dos veces para saltar. ¡Mantén el segundo toque para llegar más alto!', 'trick-ollie-keys': 'Espacio para saltar. ¡Mantenlo para llegar más alto!', 'q_trick-ollie': 'Haz {n} ollies',
    galaxy2: 'Nebulosa de Coral', galaxyN: 'Galaxia {n}', prevG: 'Galaxia anterior', nextG: 'Galaxia siguiente', locked: 'Bloqueada', unlock: 'Salta desde {n} para abrirla', galaxies: 'Galaxias', onward: 'Ir a {n}', openedP: '{n} ya está abierta. ¿Te lanzas?', jelly: '¡Rebota en las medusas y sigue las corrientes!', got1_2: '¡Planetas globo listos!', got2_2: '¡Planetas tortuga listos!', up2_2: 'Próximo: más larga, planetas globo', up3_2: 'Próximo: más larga, más energía', up4_2: 'Próximo: más larga, planetas tortuga', up5_2: 'Próximo: la más larga, más planetas',
    lang: 'Español', go: 'Surfear', again: 'Otra vez', galaxy: 'Bajíos Lácteos', best: 'Récord', ly: 'al',
    steer: 'Desliza el pulgar para girar', keys: 'Flechas o A y D para girar', flick: '¡Desliza hacia arriba para saltar!', flickKey: '¡Pulsa espacio para saltar!',
    quests: 'Misiones Diarias', power: 'Próxima Mejora', ready: 'Lista', magnet: 'Imán de estrellas', shield: 'Escudo', glow: 'Ventaja inicial',
    paused: 'En Pausa', resume: 'Seguir', quit: 'Terminar', sound: 'Sonido', close: '¡Casi!', arrived: '¡Llegaste a la Galaxia!',
    closeP: 'Llena la barra de energía para llegar a la próxima galaxia.', arrivedP: 'Lo lograste. ¡La próxima galaxia todavía se está creando!',
    need: 'Faltan {n} al', bump: '¡Muy grande!', rock: '¡Choque!', eaten: '¡Te tragó!', shielded: '¡Protegido!', full: '¡Salto listo!', chain: '¡{n} seguidas!', spin: 'Giro ×{n}', got1: '¡Planetas de rayas listos!', got2: '¡Planetas con anillos listos!', done: '¡Misión cumplida!', slope: 'Pendiente Nivel {n}', grow: 'Ampliar', grown: '¡Pendiente ampliada!', maxed: 'Nivel máximo', up2: 'Próximo: más larga, planetas de rayas', up3: 'Próximo: más larga, más energía', up4: 'Próximo: más larga, planetas con anillos', up5: 'Próximo: la más larga, más planetas',
    q_yellow: 'Recoge {n} objetos dorados', q_pink: 'Recoge {n} objetos rosas', q_blue: 'Recoge {n} objetos azules', q_planet: 'Recoge {n} planetas', q_big: 'Recoge {n} planetas gigantes', q_spin: 'Haz {n} giros completos', q_clean: 'Termina sin chocar', q_chain: 'Recoge {n} seguidas del mismo color', q_warp: 'Llega a la próxima galaxia', q_far: 'Salta {n} al en total'
  },
  zh: {
    galaxy4: '霜光星流', ice: '冲上冰壁，从顶端飞出去！', got1_4: '可以收集企鹅行星了！', got2_4: '可以收集北极熊行星了！', up2_4: '下一级：更长，出现企鹅行星', up3_4: '下一级：更长，更多能量', up4_4: '下一级：更长，出现北极熊行星', up5_4: '下一级：最长，更多行星',
    'trick-left-360': '左转 360', 'trick-right-360': '右转 360', 'spin-hint': '新招式！在空中向左或向右滑两下，轻松转体 360！', 'spin-keys': '新招式！在空中按两下左键或右键，轻松转体 360！', 'q_trick-left-360': '完成 {n} 次左转 360', 'q_trick-right-360': '完成 {n} 次右转 360',
    galaxy3: '伊奥熔岩', lava: '乘着间歇泉飞起来，小心掉落的熔岩！', got1_3: '可以收集披萨卫星了！', got2_3: '可以收集火山行星了！', up2_3: '下一级：更长，出现披萨卫星', up3_3: '下一级：更长，更多能量', up4_3: '下一级：更长，出现火山行星', up5_3: '下一级：最长，更多行星',
    'trick-front-flip': '前空翻', 'trick-back-flip': '后空翻', 'flip-hint': '在空中向上滑两下做前空翻，向下滑两下做后空翻！', 'flip-keys': '在空中按两下上键做前空翻，按两下下键做后空翻！', 'q_trick-front-flip': '完成 {n} 次前空翻', 'q_trick-back-flip': '完成 {n} 次后空翻', 'wipeout': '摔倒啦！',
    'trick-ollie-full': '满力豚跳！', 'trick-ollie-hint': '双击做豚跳，第二下按住不放可以跳得更高！', 'trick-ollie-keys': '按空格键做豚跳，按住可以跳得更高！', 'q_trick-ollie': '完成 {n} 次豚跳',
    galaxy2: '珊瑚星云', galaxyN: '第 {n} 星系', prevG: '上一个星系', nextG: '下一个星系', locked: '未解锁', unlock: '从{n}跃迁到这里即可解锁', galaxies: '选择星系', onward: '前往{n}', openedP: '{n}已开放，准备出发吧！', jelly: '踩着水母弹跳，顺着星流冲浪！', got1_2: '可以收集河豚行星了！', got2_2: '可以收集海龟行星了！', up2_2: '下一级：更长，出现河豚行星', up3_2: '下一级：更长，更多能量', up4_2: '下一级：更长，出现海龟行星', up5_2: '下一级：最长，更多行星',
    lang: '中文', go: '出发', again: '再来一次', galaxy: '银河浅滩', best: '最佳', ly: '光年',
    steer: '滑动拇指来转向', keys: '用方向键或 A、D 转向', flick: '向上快划，开始跃迁！', flickKey: '按空格键跃迁！',
    quests: '每日任务', power: '下一个强化', ready: '已就绪', magnet: '星星磁铁', shield: '防撞护盾', glow: '能量先机',
    paused: '已暂停', resume: '继续', quit: '结束本局', sound: '声音', close: '就差一点！', arrived: '抵达新星系！',
    closeP: '把能量条装满，就能到达下一个星系。', arrivedP: '跃迁成功！下一个星系还在制作中。',
    need: '还差 {n} 光年', bump: '太大了！', rock: '撞到了！', eaten: '被吞掉了！', shielded: '护盾挡住了！', full: '可以跃迁了！', chain: '连续 {n} 个！', spin: '旋转 ×{n}', got1: '可以收集条纹行星了！', got2: '可以收集光环行星了！', done: '任务完成！', slope: '星坡 {n} 级', grow: '升级', grown: '星坡升级了！', maxed: '已满级', up2: '下一级：更长，出现条纹行星', up3: '下一级：更长，更多能量', up4: '下一级：更长，出现光环行星', up5: '下一级：最长，更多行星',
    q_yellow: '收集 {n} 个金色物品', q_pink: '收集 {n} 个粉色物品', q_blue: '收集 {n} 个蓝色物品', q_planet: '收集 {n} 颗行星', q_big: '收集 {n} 颗巨型行星', q_spin: '完成 {n} 次整圈旋转', q_clean: '全程不碰撞', q_chain: '连续收集 {n} 个同色物品', q_warp: '到达下一个星系', q_far: '累计跃迁 {n} 光年'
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
