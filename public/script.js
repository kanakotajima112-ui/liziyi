const socket = io();

// Generate or Retrieve User ID for Reconnection
let userId = localStorage.getItem('guessGameUserId');
if (!userId) {
    userId = 'user_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('guessGameUserId', userId);
}

// DOM Elements
const lobbyScreen = document.getElementById('lobby-screen');
const gameScreen = document.getElementById('game-screen');
const nicknameInput = document.getElementById('nickname-input');
const roomCodeInput = document.getElementById('room-code-input');
const createRoomBtn = document.getElementById('create-room-btn');
const joinRoomBtn = document.getElementById('join-room-btn');
const displayRoomCode = document.getElementById('display-room-code');
const myRoleSpan = document.getElementById('my-role');
const myNicknameSpan = document.getElementById('my-nickname');
const opponentStatus = document.getElementById('opponent-status');
const gameStatus = document.getElementById('game-status');
const setupArea = document.getElementById('setup-area');
const playArea = document.getElementById('play-area');
const targetInput = document.getElementById('target-input');
const submitTargetBtn = document.getElementById('submit-target-btn');
const turnIndicator = document.getElementById('turn-indicator');
const guessInput = document.getElementById('guess-input');
const submitGuessBtn = document.getElementById('submit-guess-btn');
const historyList = document.getElementById('history-list');
const rulesBtn = document.getElementById('rules-btn');
const rulesModal = document.getElementById('rules-modal');
const closeModal = document.querySelector('.close-modal');
const resultModal = document.getElementById('result-modal');
const resultTitle = document.getElementById('result-title');
const resultMessage = document.getElementById('result-message');
const myFinalTarget = document.getElementById('my-final-target');
const opponentFinalTarget = document.getElementById('opponent-final-target');
const modalRestartBtn = document.getElementById('modal-restart-btn');
const modalExitBtn = document.getElementById('modal-exit-btn');
const restartBtn = document.getElementById('restart-btn');
const exitBtn = document.getElementById('exit-btn');

let currentRoomCode = null;
let myRole = null;

// UI Helpers
function showScreen(screen) {
    lobbyScreen.classList.add('hidden');
    gameScreen.classList.add('hidden');
    screen.classList.remove('hidden');
}

function showModal(modal) {
    modal.classList.remove('hidden');
}

function hideModal(modal) {
    modal.classList.add('hidden');
}

// Input Validation
function validateNumber(input) {
    return /^\d{5}$/.test(input);
}

// Event Listeners
createRoomBtn.addEventListener('click', () => {
    const nickname = nicknameInput.value.trim() || '玩家A';
    socket.emit('createRoom', { nickname, userId });
});

joinRoomBtn.addEventListener('click', () => {
    const nickname = nicknameInput.value.trim();
    const roomCode = roomCodeInput.value.trim();
    if (!roomCode) return alert('请输入房间号');
    socket.emit('joinRoom', { roomCode, nickname, userId });
});

submitTargetBtn.addEventListener('click', () => {
    const target = targetInput.value;
    if (!validateNumber(target)) {
        alert('请输入5位纯数字');
        return;
    }
    socket.emit('setTarget', { roomCode: currentRoomCode, target });
    submitTargetBtn.disabled = true;
    targetInput.disabled = true;
    gameStatus.textContent = '已提交目标，等待对方...';
});

submitGuessBtn.addEventListener('click', () => {
    const guess = guessInput.value;
    if (!validateNumber(guess)) {
        alert('请输入5位纯数字');
        return;
    }
    socket.emit('submitGuess', { roomCode: currentRoomCode, guess });
    guessInput.value = '';
});

restartBtn.addEventListener('click', () => {
    socket.emit('restartGame', { roomCode: currentRoomCode });
});

modalRestartBtn.addEventListener('click', () => {
    hideModal(resultModal);
    socket.emit('restartGame', { roomCode: currentRoomCode });
});

exitBtn.addEventListener('click', () => {
    location.reload();
});

modalExitBtn.addEventListener('click', () => {
    location.reload();
});

// Rules Modal
rulesBtn.addEventListener('click', () => showModal(rulesModal));
closeModal.addEventListener('click', () => hideModal(rulesModal));
window.addEventListener('click', (e) => {
    if (e.target === rulesModal) hideModal(rulesModal);
});

// Socket Events
socket.on('roomJoined', (data) => {
    currentRoomCode = data.roomCode;
    myRole = data.role;
    
    showScreen(gameScreen);
    displayRoomCode.textContent = data.roomCode;
    myRoleSpan.textContent = data.role === 'A' ? '玩家A' : '玩家B';
    // If nickname wasn't set locally (reconnect), we might need to fetch it or wait for update
    // But typically user inputs nickname on join. On reconnect, we might update UI later.
});

socket.on('playerUpdate', (data) => {
    // Update opponent status
    if (data.count < 2) {
        opponentStatus.textContent = '对方状态: 等待加入...';
        gameStatus.textContent = '等待对方加入...';
    } else {
        const opponent = data.players.find(p => p.role !== myRole);
        if (opponent) {
            opponentStatus.textContent = `对方状态: ${opponent.online ? '在线' : '离线'}`;
            // If reconnecting, update my nickname if server has it
            const me = data.players.find(p => p.role === myRole);
            if (me) {
                myNicknameSpan.textContent = me.nickname;
            }
        }
    }
});

socket.on('gamePhase', (phase) => {
    if (phase === 'setup') {
        setupArea.classList.remove('hidden');
        playArea.classList.add('hidden');
        gameStatus.textContent = '请设置目标数字';
        // Reset UI if needed
        targetInput.disabled = false;
        targetInput.value = '';
        submitTargetBtn.disabled = false;
        historyList.innerHTML = '';
        hideModal(resultModal);
    } else if (phase === 'playing') {
        setupArea.classList.add('hidden');
        playArea.classList.remove('hidden');
        gameStatus.textContent = '游戏进行中';
    }
});

socket.on('targetSet', (target) => {
    // My target set confirmed
    gameStatus.textContent = '目标已设置，等待游戏开始';
});

socket.on('opponentStatus', (msg) => {
    opponentStatus.textContent = `对方状态: ${msg}`;
});

socket.on('turnChange', (data) => {
    const isMyTurn = data.turnRole === myRole;
    turnIndicator.textContent = `当前回合: ${data.turnNickname} (${data.turnRole})`;
    turnIndicator.style.color = isMyTurn ? 'green' : 'red';
    
    submitGuessBtn.disabled = !isMyTurn;
    guessInput.disabled = !isMyTurn;
    if (isMyTurn) {
        guessInput.focus();
        gameStatus.textContent = '轮到你了，请提问';
    } else {
        gameStatus.textContent = '对方思考中...';
    }
});

socket.on('guessResult', (data) => {
    const item = document.createElement('div');
    item.className = 'history-item';
    item.innerHTML = `
        <span>${data.nickname} (${data.role}) 猜: ${data.guess}</span>
        <span style="font-weight:bold; color: var(--primary-color)">反馈: ${data.feedback}位正确</span>
    `;
    historyList.prepend(item);
});

socket.on('gameOver', (data) => {
    showModal(resultModal);
    const isWinner = data.winner === myRole;
    resultTitle.textContent = isWinner ? '恭喜获胜！' : '遗憾落败';
    resultMessage.textContent = `${data.winnerNickname} 猜中了目标数字！`;
    
    // Find my target and opponent target
    // data.targets has A and B
    const myTarget = data.targets[myRole];
    const opTarget = data.targets[myRole === 'A' ? 'B' : 'A'];
    
    myFinalTarget.textContent = myTarget;
    opponentFinalTarget.textContent = opTarget;
    
    gameStatus.textContent = '游戏结束';
    submitGuessBtn.disabled = true;
});

socket.on('gameReset', () => {
    // Reset handled by gamePhase('setup') usually, but let's clear inputs
    targetInput.value = '';
    guessInput.value = '';
    historyList.innerHTML = '';
    hideModal(resultModal);
});

socket.on('playerDisconnected', (data) => {
    // alert(`${data.nickname} 已断开连接`);
    opponentStatus.textContent = '对方状态: 离线 (等待重连...)';
});

socket.on('error', (msg) => {
    alert(msg);
});
