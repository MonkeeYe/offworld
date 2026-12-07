(() => {
  const DIR_N = 1, DIR_E = 2, DIR_S = 4, DIR_W = 8;
  const DIRS = [
    { bit: DIR_N, dr: -1, dc: 0, opp: DIR_S },
    { bit: DIR_E, dr: 0,  dc: 1, opp: DIR_W },
    { bit: DIR_S, dr: 1,  dc: 0, opp: DIR_N },
    { bit: DIR_W, dr: 0,  dc: -1, opp: DIR_E }
  ];

  // 顺时针旋转 mask k 次 (每次 90 度)
  function rotateMask(mask, k) {
    let m = mask & 15;
    const steps = ((k % 4) + 4) % 4;
    for (let i = 0; i < steps; i++) {
      m = ((m << 1) & 15) | ((m & 8) >> 3);
    }
    return m;
  }

  // 计算从 currentMask 顺时针转到 targetMask 需要的步数 (0..3)
  function stepsToTarget(currentMask, targetMask) {
    for (let k = 0; k < 4; k++) {
      if (rotateMask(currentMask, k) === targetMask) return k;
    }
    return 0;
  }

  // 获取一个管件所有可能的去重旋转状态 (例如直管只有 2 种不同状态，其他有 4 种)
  function getUniqueRotations(baseMask) {
    if (baseMask === 0 || baseMask === 15) return [baseMask];
    const list = [];
    for (let k = 0; k < 4; k++) {
      const m = rotateMask(baseMask, k);
      if (!list.includes(m)) list.push(m);
    }
    return list;
  }

  /**
   * --------------------------------------------------------------------------
   * 唯一解回溯剪枝求解器 (Exact Unique-Solution Verifier)
   * 输入: size, masks (长度为 size*size 的数组，表示每个格子的管件形状)
   * 返回: 合法解的数量 (最多计数到 2，一旦超过 1 立即提前终止以提升性能)
   * 合法解定义:
   *   1. 所有边缘不向外伸出端口
   *   2. 所有相邻格子端口严格匹配 (有线对有线，无线对无线)
   *   3. 整张图连通 (所有非空格子构成一棵单一生成树，无孤岛、无闭环)
   * --------------------------------------------------------------------------
   */
  function countSolutions(size, baseMasks, limit = 2) {
    const total = size * size;
    const options = new Array(total);
    let activeCells = 0;
    let totalDegree = 0;

    for (let i = 0; i < total; i++) {
      const m = baseMasks[i];
      if (m !== 0) {
        activeCells++;
        totalDegree += ((m & 1) ? 1 : 0) + ((m & 2) ? 1 : 0) + ((m & 4) ? 1 : 0) + ((m & 8) ? 1 : 0);
      }
      const r = Math.floor(i / size);
      const c = i % size;
      // 预过滤：剔除直接出界的旋转方向
      const validRots = getUniqueRotations(m).filter(rot => {
        if (r === 0 && (rot & DIR_N)) return false;
        if (r === size - 1 && (rot & DIR_S)) return false;
        if (c === 0 && (rot & DIR_W)) return false;
        if (c === size - 1 && (rot & DIR_E)) return false;
        return true;
      });
      if (validRots.length === 0) return 0;
      options[i] = validRots;
    }

    // 树的基本性质校验：边数必须等于 非空格数 - 1
    if (totalDegree !== 2 * (activeCells - 1)) return 0;

    // 按候选旋转数从少到多排序（MRV 启发式，极大加速回溯剪枝）
    // 同时保持网格相邻约束传播：按行优先扫描最容易利用上/左邻居剪枝，
    // 结合候选数量进行逐格回溯
    const grid = new Array(total).fill(0);
    let found = 0;

    // 检查连通性（因为边数已锁定为 N-1，只要全图连通就必然无环！）
    function isSingleTree() {
      let startIdx = -1;
      for (let i = 0; i < total; i++) {
        if (grid[i] !== 0) { startIdx = i; break; }
      }
      if (startIdx === -1) return false;
      const visited = new Uint8Array(total);
      const queue = [startIdx];
      visited[startIdx] = 1;
      let count = 0;
      while (queue.length > 0) {
        const curr = queue.pop();
        count++;
        const r = Math.floor(curr / size);
        const c = curr % size;
        const m = grid[curr];
        if ((m & DIR_N) && r > 0) {
          const ni = curr - size;
          if (!visited[ni]) { visited[ni] = 1; queue.push(ni); }
        }
        if ((m & DIR_E) && c < size - 1) {
          const ni = curr + 1;
          if (!visited[ni]) { visited[ni] = 1; queue.push(ni); }
        }
        if ((m & DIR_S) && r < size - 1) {
          const ni = curr + size;
          if (!visited[ni]) { visited[ni] = 1; queue.push(ni); }
        }
        if ((m & DIR_W) && c > 0) {
          const ni = curr - 1;
          if (!visited[ni]) { visited[ni] = 1; queue.push(ni); }
        }
      }
      return count === activeCells;
    }

    function backtrack(idx) {
      if (found >= limit) return;
      if (idx === total) {
        if (isSingleTree()) {
          found++;
        }
        return;
      }

      const r = Math.floor(idx / size);
      const c = idx % size;
      const reqN = (r > 0) ? ((grid[idx - size] & DIR_S) !== 0) : false;
      const reqW = (c > 0) ? ((grid[idx - 1] & DIR_E) !== 0) : false;

      const cands = options[idx];
      for (let i = 0; i < cands.length; i++) {
        const m = cands[i];
        // 必须与上方和左侧已确定的邻居端口完全匹配
        if (((m & DIR_N) !== 0) !== reqN) continue;
        if (((m & DIR_W) !== 0) !== reqW) continue;
        // 局部小环剪枝：避免 1-1 端点直接互连成孤立双节点（当总格数 > 2 时）
        if (activeCells > 2) {
          if (reqN && m === DIR_N && grid[idx - size] === DIR_S) continue;
          if (reqW && m === DIR_W && grid[idx - 1] === DIR_E) continue;
        }

        grid[idx] = m;
        backtrack(idx + 1);
        if (found >= limit) return;
      }
      grid[idx] = 0;
    }

    backtrack(0);
    return found;
  }

  /**
   * --------------------------------------------------------------------------
   * 随机生成树 + 唯一解保证关卡生成器
   * --------------------------------------------------------------------------
   */
  // 根据唯一正解 solution 生成打乱后的初始状态与理论最少步数
  function createLevelObject(size, solutionMasks, name) {
    const total = size * size;
    const initialMasks = new Array(total);
    let par = 0;

    for (let i = 0; i < total; i++) {
      const sol = solutionMasks[i];
      if (sol === 0) {
        initialMasks[i] = 0;
        continue;
      }
      // 随机旋转 1~3 次（尽量避免太多格子一开始就处于正确位置）
      let rot = Math.floor(Math.random() * 4);
      if (rot === 0 && Math.random() < 0.8) {
        rot = 1 + Math.floor(Math.random() * 3);
      }
      const initM = rotateMask(sol, rot);
      initialMasks[i] = initM;
      par += stepsToTarget(initM, sol);
    }

    // 防止整盘意外全部归位
    if (par === 0) {
      initialMasks[0] = rotateMask(solutionMasks[0], 1);
      par = stepsToTarget(initialMasks[0], solutionMasks[0]);
    }

    return {
      name,
      size,
      solution: solutionMasks,
      initial: initialMasks,
      par
    };
  }

  /**
   * --------------------------------------------------------------------------
   * 内置 10 个精心设计并经严格验证具有【唯一正确解】的递进关卡
   * 第 1-2 关：3×3 入门
   * 第 3-7 关：5×5 进阶
   * 第 8-10 关：7×7 挑战
   * --------------------------------------------------------------------------
   */
  const PRESET_LEVELS = window.CIRCUIT_LEVELS.map(level => {
    if(countSolutions(level.size,level.solution,2)!==1)throw new Error('电路关卡必须具有唯一解');
    return createLevelObject(level.size,level.solution,level.name);
  });
  const request = new URLSearchParams(location.search);
  const session = request.get('session') || '';
  document.body.classList.toggle('mobile-layout',request.get('layout')==='mobile');
  const requestedLevel = Number(request.get('level') || 4);
  const selectedLevel = Math.max(0,window.CIRCUIT_LEVELS.findIndex(level=>level.id===requestedLevel));
  /**
   * --------------------------------------------------------------------------
   * 游戏状态管理
   * --------------------------------------------------------------------------
   */
  const state = {
    phase: 'ready', deadline:0,
    currentLevelIdx: 0,      // 0..9 为内置关卡，-1 为随机生成关卡
    levelData: null,         // 当前关卡数据 { name, size, solution, initial, par }
    tiles: [],               // 每个格子状态: { baseMask, rotSteps, visualDeg, locked }
    history: [],             // 撤销栈
    moves: 0,
    elapsedSeconds: 0,
    timerId: null,
    isWon: false,
    hintIdx: -1,
    completedLevels: new Set() // 记录已通关的内置关卡索引
  };

  // DOM 引用
  const elBoardGrid = document.getElementById('boardGrid');
  const elLevelSelector = document.getElementById('levelSelector');
  const elLevelSubtitle = document.getElementById('levelSubtitle');
  const elModeBadge = document.getElementById('modeBadge');
  const elMovesDisplay = document.getElementById('movesDisplay');
  const elParDisplay = document.getElementById('parDisplay');
  const elTimerDisplay = document.getElementById('timerDisplay');
  const elPoweredCount = document.getElementById('poweredCount');
  const elWarningBadge = document.getElementById('warningBadge');
  const elWarningText = document.getElementById('warningText');
  const elGridSizeLabel = document.getElementById('gridSizeLabel');
  const elBtnStart=document.getElementById('btnStart');
  let attemptsUsed=Math.max(0,Math.min(3,Number(request.get('attempts'))||0));
  const embedded=window.parent!==window;
  const parentOrigin=location.protocol==='file:'?'*':location.origin;
  function tellParent(type,extra={}){window.parent.postMessage({type,version:1,game:'circuit',session,...extra},parentOrigin)}
  const elBtnHint = document.getElementById('btnHint');

  // 结算弹窗 DOM
  const elWinModal = document.getElementById('winModal');
  const elWinLevelTitle = document.getElementById('winLevelTitle');
  const elWinTime = document.getElementById('winTime');
  const elWinMoves = document.getElementById('winMoves');
  const elWinPar = document.getElementById('winPar');
  const elWinEfficiencyBadge = document.getElementById('winEfficiencyBadge');
  const elBtnWinReplay = document.getElementById('btnWinReplay');

  // Toast 提示
  let toastTimeout = null;
  function showToast(msg) {
    const box = document.getElementById('toastBox');
    const text = document.getElementById('toastMsg');
    text.textContent = msg;
    box.classList.remove('opacity-0');
    box.classList.add('opacity-100');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      box.classList.remove('opacity-100');
      box.classList.add('opacity-0');
    }, 1800);
  }

  // 格式化时间 MM:SS
  function formatTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function canInteract(){
    if(state.phase!=='running'||state.isWon)return false;
    if(Date.now()>=state.deadline){timeExpired();return false}return true;
  }
  function timeExpired(){
    if(state.phase!=='running')return;
    state.phase='timeout';stopTimer();elTimerDisplay.textContent='00:00';elBtnHint.disabled=true;
    if(embedded)tellParent('moon-worker:minigame-timeout');
    showTimeout();
  }
  function showTimeout(){
    state.phase='timeout';stopTimer();document.getElementById('resultTitle').textContent='时间到了';
    elWinLevelTitle.textContent=attemptsUsed>=3?'三次机会已用完。先整理其他材料吧。':'要不休息一下，再来试试？';
    document.getElementById('winMetrics').hidden=true;elWinEfficiencyBadge.textContent='';
    elWinModal.classList.remove('hidden');elWinModal.classList.add('flex');elBtnStart.disabled=attemptsUsed>=3;elBtnHint.disabled=true;
  }
  function startAttempt(){
    if(attemptsUsed>=3||state.phase==='running'||state.phase==='waiting'||state.isWon)return;
    state.phase='waiting';elBtnStart.disabled=true;
    if(embedded)tellParent('moon-worker:minigame-start');else beginAttempt(Date.now()+60000,++attemptsUsed);
  }
  function beginAttempt(deadline,used){
    attemptsUsed=used;loadPresetLevel(selectedLevel);state.phase='running';state.deadline=deadline;
    document.getElementById('attemptsDisplay').textContent=3-attemptsUsed;
    document.getElementById('readyNote').hidden=true;elBtnStart.hidden=true;elBtnHint.disabled=false;startTimer();
  }
  function startTimer(){
    stopTimer();state.timerId=setInterval(()=>{
      if(state.phase!=='running')return;
      const remaining=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));
      state.elapsedSeconds=Math.min(60,Math.floor((Date.now()-(state.deadline-60000))/1000));
      elTimerDisplay.textContent=formatTime(remaining);if(!remaining)timeExpired();
    },100);
  }
  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  // 渲染顶部 1-10 关选择器
  function renderLevelSelector() {
    elLevelSelector.textContent='5×5 · 线路调试';
  }

  // 加载内置关卡
  function loadPresetLevel(idx) {
    state.currentLevelIdx = idx;
    const raw = PRESET_LEVELS[idx];
    // 每次重新进入关卡重新打乱一次初始角度，保证可重玩性
    const fresh = createLevelObject(raw.size, raw.solution, raw.name);
    initBoardWithLevel(fresh, false);
  }

  // 初始化棋盘状态与 DOM
  function initBoardWithLevel(levelObj, isRandom) {
    state.levelData = levelObj;
    state.history = [];
    state.moves = 0;
    state.elapsedSeconds = 0;
    state.isWon = false;
    state.hintIdx = -1;

    elWinModal.classList.add('hidden');
    elWinModal.classList.remove('flex');

    elLevelSubtitle.textContent = levelObj.name;
    elModeBadge.textContent = isRandom ? '随机·唯一解' : '唯一解验证';
    elGridSizeLabel.textContent = `${levelObj.size}×${levelObj.size}`;
    elParDisplay.textContent = levelObj.par;
    elMovesDisplay.textContent = '0';
    elTimerDisplay.textContent = '01:00';

    state.tiles = levelObj.initial.map((initMask) => ({
      baseMask: initMask,
      rotSteps: 0,
      visualDeg: 0,
      locked: false
    }));

    renderLevelSelector();
    buildBoardDOM();
    evaluateCircuit();
  }

  // 构建 SVG 管件图形 (基于 baseMask 朝向，旋转由外层 .rotor 控制)
  function createTileSVG(baseMask, isSource) {
    const degree = ((baseMask & 1) ? 1 : 0) + ((baseMask & 2) ? 1 : 0) +
                   ((baseMask & 4) ? 1 : 0) + ((baseMask & 8) ? 1 : 0);

    let paths = '';
    // 从中心 (50,50) 向各有效方向绘制线段
    if (baseMask & DIR_N) paths += `<line x1="50" y1="50" x2="50" y2="0" />`;
    if (baseMask & DIR_E) paths += `<line x1="50" y1="50" x2="100" y2="50" />`;
    if (baseMask & DIR_S) paths += `<line x1="50" y1="50" x2="50" y2="100" />`;
    if (baseMask & DIR_W) paths += `<line x1="50" y1="50" x2="0" y2="50" />`;

    // 中心节点造型：
    // - 电源：双层能量核心环
    // - 端点 (degree === 1)：方形/圆形焊点终端
    // - 转角/T字：圆润节点焊盘
    let centerNode = '';
    if (isSource) {
      centerNode = `
        <circle class="source-ring" cx="50" cy="50" r="24" fill="none" stroke="var(--source-amber)" stroke-width="3" />
        <circle cx="50" cy="50" r="15" fill="#0d1424" stroke="var(--source-amber)" stroke-width="4" />
        <circle cx="50" cy="50" r="6" fill="var(--source-amber)" />
      `;
    } else if (degree === 1) {
      centerNode = `
        <rect x="36" y="36" width="28" height="28" rx="7" fill="#0d1424" stroke="currentColor" stroke-width="5" />
        <circle cx="50" cy="50" r="5" fill="currentColor" />
      `;
    } else {
      centerNode = `
        <circle cx="50" cy="50" r="8.5" fill="currentColor" />
      `;
    }

    return `
      <svg viewBox="0 0 100 100" class="w-full h-full overflow-visible pointer-events-none">
        <g class="wire-group" stroke="currentColor" stroke-width="11" stroke-linecap="round" fill="none">
          ${paths}
        </g>
        <g class="node-group">
          ${centerNode}
        </g>
      </svg>
    `;
  }

  // 构建棋盘网格 DOM
  function buildBoardDOM() {
    const size = state.levelData.size;
    const centerIdx = Math.floor(size / 2) * size + Math.floor(size / 2);

    elBoardGrid.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
    elBoardGrid.style.gridTemplateRows = `repeat(${size}, minmax(0, 1fr))`;
    elBoardGrid.innerHTML = '';

    state.tiles.forEach((tile, idx) => {
      const isSource = idx === centerIdx;
      const cell = document.createElement('div');
      cell.className = 'circuit-tile flex items-center justify-center';
      if (isSource) cell.classList.add('is-source');
      cell.dataset.index = idx;
      cell.tabIndex=0;cell.setAttribute('role','button');
      cell.setAttribute('aria-label','第 '+(idx+1)+' 个节点，回车旋转，L 锁定');
      cell.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();rotateTile(idx,1,true);}
        if(event.key==='l'||event.key==='L'){event.preventDefault();toggleTileLock(idx);}
      });

      // 旋转容器
      const rotor = document.createElement('div');
      rotor.className = 'rotor flex items-center justify-center';
      rotor.innerHTML = createTileSVG(tile.baseMask, isSource);
      cell.appendChild(rotor);

      // 右上角锁定小图标
      const lockBadge = document.createElement('div');
      lockBadge.className = 'lock-badge hidden absolute top-1 right-1 w-4 h-4 rounded-md bg-slate-900/90 border border-slate-600/80 items-center justify-center text-slate-300 pointer-events-none';
      lockBadge.innerHTML = `
        <svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      `;
      cell.appendChild(lockBadge);

      // 绑定鼠标与触屏交互（左键/轻触旋转，右键/长按 350ms 锁定）
      bindTileInteractions(cell, idx);
      elBoardGrid.appendChild(cell);
    });
  }

  // 统一处理单格交互：左键点击 / 触屏短按旋转，右键 / 长按锁定
  function bindTileInteractions(cell, idx) {
    let pressTimer = null;
    let longPressTriggered = false;
    let pointerDownActive = false;

    cell.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      toggleTileLock(idx);
    });

    cell.addEventListener('pointerdown', (e) => {
      if (!canInteract()) return;
      // 忽略鼠标右键（由 contextmenu 处理）
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      pointerDownActive = true;
      longPressTriggered = false;

      pressTimer = setTimeout(() => {
        if (pointerDownActive) {
          longPressTriggered = true;
          toggleTileLock(idx);
        }
      }, 350);
    });

    const cancelPress = () => {
      pointerDownActive = false;
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    cell.addEventListener('pointerup', (e) => {
      if (!pointerDownActive) return;
      const wasLong = longPressTriggered;
      cancelPress();
      if (!wasLong && canInteract()) {
        rotateTile(idx, 1, true);
      }
    });

    cell.addEventListener('pointerleave', cancelPress);
    cell.addEventListener('pointercancel', cancelPress);
  }

  // 切换格子锁定状态
  function toggleTileLock(idx) {
    if (!canInteract()) return;
    const tile = state.tiles[idx];
    tile.locked = !tile.locked;
    updateTileVisuals();
    showToast(tile.locked ? '已锁定节点（再次长按或右键解锁）' : '已解除节点锁定');
  }

  // 顺时针旋转指定格子
  function rotateTile(idx, deltaSteps = 1, recordHistory = true) {
    if (!canInteract()) return;
    const tile = state.tiles[idx];
    const cellEl = elBoardGrid.children[idx];

    if (tile.locked) {
      cellEl.classList.remove('shake-locked');
      void cellEl.offsetWidth; // 触发重排以重播抖动动画
      cellEl.classList.add('shake-locked');
      showToast('该节点已锁定，请先解锁');
      return;
    }

    if (recordHistory) {
      state.history.push({ idx, deltaSteps });
      state.moves++;
      elMovesDisplay.textContent = state.moves;
    }

    tile.rotSteps = (tile.rotSteps + deltaSteps + 4) % 4;
    tile.visualDeg += deltaSteps * 90;

    // 清除提示状态
    if (state.hintIdx === idx) {
      state.hintIdx = -1;
    }

    evaluateCircuit();
  }

  // 智能提示：找出第一个尚未转到唯一正解角度的格子并高亮
  function triggerHint() {
    if (!canInteract() || !state.levelData) return;
    const sol = state.levelData.solution;
    const candidates = [];

    state.tiles.forEach((t, idx) => {
      const currMask = rotateMask(t.baseMask, t.rotSteps);
      if (currMask !== sol[idx]) {
        candidates.push(idx);
      }
    });

    if (candidates.length === 0) return;

    // 优先提示未锁定的错误格子
    const unlockedCands = candidates.filter(i => !state.tiles[i].locked);
    const pool = unlockedCands.length > 0 ? unlockedCands : candidates;
    const pick = pool[0];

    state.hintIdx = pick;
    updateTileVisuals();
    showToast(state.tiles[pick].locked
      ? '提示：高亮节点角度有误（请先解锁再旋转）'
      : '提示：已高亮一个需要调整方向的节点');
  }

  /**
   * --------------------------------------------------------------------------
   * 实时连通性检测 (BFS) + 回路/出界/未对接端口检测 + 通关判定
   * --------------------------------------------------------------------------
   */
  function evaluateCircuit() {
    const size = state.levelData.size;
    const total = size * size;
    const centerIdx = Math.floor(size / 2) * size + Math.floor(size / 2);

    const currentMasks = state.tiles.map(t => rotateMask(t.baseMask, t.rotSteps));
    const powered = new Uint8Array(total);
    const inLoop = new Uint8Array(total);

    let hasOutOfBounds = false;
    let hasDanglingPort = false;
    let hasCycle = false;

    // 1. 检查所有格子的出界情况与端口两两对接情况
    for (let i = 0; i < total; i++) {
      const r = Math.floor(i / size);
      const c = i % size;
      const m = currentMasks[i];

      for (const d of DIRS) {
        if (m & d.bit) {
          const nr = r + d.dr;
          const nc = c + d.dc;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
            hasOutOfBounds = true;
            hasDanglingPort = true;
          } else {
            const ni = nr * size + nc;
            if ((currentMasks[ni] & d.opp) === 0) {
              hasDanglingPort = true;
            }
          }
        }
      }
    }

    // 2. 从中心电源进行 BFS 遍历，统计通电节点并检测是否形成闭环
    const parent = new Int32Array(total).fill(-1);
    const queue = [centerIdx];
    powered[centerIdx] = 1;
    let poweredTotal = 0;

    while (queue.length > 0) {
      const curr = queue.shift();
      poweredTotal++;
      const r = Math.floor(curr / size);
      const c = curr % size;
      const m = currentMasks[curr];

      for (const d of DIRS) {
        if ((m & d.bit) === 0) continue;
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;

        const ni = nr * size + nc;
        // 只有双方端口互相对接才形成导通边
        if ((currentMasks[ni] & d.opp) === 0) continue;

        if (!powered[ni]) {
          powered[ni] = 1;
          parent[ni] = curr;
          queue.push(ni);
        } else if (ni !== parent[curr]) {
          // 遇到已通电且非父节点的邻居 -> 发现闭环！
          hasCycle = true;
          inLoop[curr] = 1;
          inLoop[ni] = 1;
        }
      }
    }

    // 统计所有非空格子总数
    const activeTotal = currentMasks.filter(m => m !== 0).length;
    elPoweredCount.textContent = `${poweredTotal}/${activeTotal}`;


    // 异常警示栏更新
    if (hasCycle) {
      elWarningBadge.classList.remove('hidden');
      elWarningBadge.classList.add('inline-flex');
      elWarningText.textContent = '警告：检测到闭环回路';
    } else if (hasOutOfBounds) {
      elWarningBadge.classList.remove('hidden');
      elWarningBadge.classList.add('inline-flex');
      elWarningText.textContent = '提示：存在指向边界外的端口';
    } else {
      elWarningBadge.classList.add('hidden');
      elWarningBadge.classList.remove('inline-flex');
    }

    // 刷新每个格子的视觉表现
    updateTileVisuals(powered, inLoop);

    // 3. 通关判定：全部非空格子通电 + 无悬空端口 + 无出界 + 无闭环
    if (poweredTotal === activeTotal && !hasDanglingPort && !hasOutOfBounds && !hasCycle) {
      handleLevelWin();
    }
  }

  // 更新棋盘上每个格子的样式、旋转角度与发光颜色
  function updateTileVisuals(poweredArr, inLoopArr) {
    const size = state.levelData.size;
    const centerIdx = Math.floor(size / 2) * size + Math.floor(size / 2);

    state.tiles.forEach((tile, idx) => {
      const cell = elBoardGrid.children[idx];
      if (!cell) return;

      const isSource = idx === centerIdx;
      const isPowered = poweredArr ? poweredArr[idx] === 1 : cell.classList.contains('is-powered');
      const isLoop = inLoopArr ? inLoopArr[idx] === 1 : cell.classList.contains('is-loop');

      cell.classList.toggle('is-powered', isPowered);
      cell.classList.toggle('is-loop', isLoop);
      cell.classList.toggle('is-locked', tile.locked);
      cell.classList.toggle('is-hint', state.hintIdx === idx);

      // 更新旋转角度
      const rotor = cell.querySelector('.rotor');
      rotor.style.transform = `rotate(${tile.visualDeg}deg)`;

      // 更新 SVG 导线颜色与霓虹发光
      const svg = rotor.querySelector('svg');
      svg.classList.remove('glow-cyan', 'glow-amber', 'glow-red');

      if (isLoop) {
        svg.style.color = 'var(--wire-loop)';
        svg.classList.add('glow-red');
      } else if (isSource) {
        svg.style.color = 'var(--source-amber)';
        svg.classList.add('glow-amber');
      } else if (isPowered) {
        svg.style.color = 'var(--wire-on)';
        svg.classList.add('glow-cyan');
      } else {
        svg.style.color = 'var(--wire-off)';
      }

      // 锁徽标显示控制
      const lockBadge = cell.querySelector('.lock-badge');
      if (tile.locked) {
        lockBadge.classList.remove('hidden');
        lockBadge.classList.add('flex');
      } else {
        lockBadge.classList.add('hidden');
        lockBadge.classList.remove('flex');
      }
    });
  }

  // 过关处理与结算弹窗
  function handleLevelWin(){
    if(!canInteract())return;
    state.isWon=true;state.phase='won';stopTimer();elBtnHint.disabled=true;elBtnStart.hidden=true;
    if(embedded)tellParent('moon-worker:minigame-complete',{level:window.CIRCUIT_LEVELS[state.currentLevelIdx].id,moves:state.moves,seconds:Math.floor((Date.now()-(state.deadline-60000))/1000)});
    state.hintIdx = -1;
    stopTimer();

    if (state.currentLevelIdx >= 0) {
      state.completedLevels.add(state.currentLevelIdx);
      renderLevelSelector();
    }

    document.getElementById('resultTitle').textContent='调试完成';document.getElementById('winMetrics').hidden=false;
    elWinLevelTitle.textContent='实践经历已写入简历，本局不再重复挑战。';
    elWinTime.textContent = formatTime(state.elapsedSeconds);
    elWinMoves.textContent = state.moves;
    elWinPar.textContent = state.levelData.par;

    if (state.moves <= state.levelData.par) {
      elWinEfficiencyBadge.textContent = '★ 完美效率！达到理论最少步数';
      elWinEfficiencyBadge.className = 'text-xs px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 mb-5';
    } else {
      const diff = state.moves - state.levelData.par;
      elWinEfficiencyBadge.textContent = `全线通电！比理论最少多 ${diff} 步`;
      elWinEfficiencyBadge.className = 'text-xs px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 mb-5';
    }

    setTimeout(() => {
      if(!state.isWon)return;
      elWinModal.classList.remove('hidden');
      elWinModal.classList.add('flex');
    }, 320);
  }

  elBtnHint.addEventListener('click',triggerHint);elBtnStart.addEventListener('click',startAttempt);
  elBtnWinReplay.addEventListener('click',()=>{
    elWinModal.classList.add('hidden');elWinModal.classList.remove('flex');
    if(!state.isWon){state.phase='ready';elBtnStart.hidden=false;elBtnStart.disabled=attemptsUsed>=3;document.getElementById('readyNote').hidden=false}
  });
  window.addEventListener('keydown',event=>{if(event.key==='h'||event.key==='H'){event.preventDefault();triggerHint()}});
  window.addEventListener('message',event=>{
    if(!embedded||event.source!==window.parent||location.protocol!=='file:'&&event.origin!==location.origin)return;
    const data=event.data;if(!data||data.version!==1||data.game!=='circuit'||data.session!==session)return;
    if(data.type==='moon-worker:minigame-layout')document.body.classList.toggle('mobile-layout',!!data.mobile);
    if(data.type==='moon-worker:minigame-started'&&state.phase==='waiting')beginAttempt(data.deadline,3-data.remaining);
    if(data.type==='moon-worker:minigame-result'&&data.result==='timeout'){state.isWon=false;showTimeout()}
  });
  window.addEventListener('pagehide',stopTimer);
  window.addEventListener('DOMContentLoaded',()=>{
    loadPresetLevel(selectedLevel);elBtnHint.disabled=true;document.getElementById('attemptsDisplay').textContent=3-attemptsUsed;elBtnStart.disabled=attemptsUsed>=3;
  });
})();
