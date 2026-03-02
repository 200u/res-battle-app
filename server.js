const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, { 
  cors: { origin: '*' },
  pingInterval: 25000,
  pingTimeout: 60000
});

app.use(express.static('public'));

// 議題リスト
const DEBATE_TOPICS = [
  'AIが人間の仕事を奪うことは避けられないのか？',
  'リモートワークは本当に効率的か？',
  'SNSは社会にいい影響をもたらしているか？',
  '学歴は成功に必要な条件か？',
  'テレビゲームは教育的価値はあるか？',
  '生成AIの著作権問題について、企業は誠実に対応すべきか？',
  'Web3とメタバースは次のインターネットになるか？',
  '仮想通貨はバブルか、それとも必然か？',
  'テレビはもう不要な媒体か？',
  'YouTubeなどのプラットフォームは言論の自由を脅かしているか？',
  '月給制より成果主義の方が公平か？',
  '副業は奨励されるべきか？',
  '四季の存在は本当に必要か？',
  'コーヒーは健康食か有害物か？',
  'フリーランスは正社員より自由か？',
  'オンライン学習は対面教育を置き換えられるか？',
  '電話による連絡はもう古いか？',
  'NFTは詐欺か革新か？',
  'キャッシュレス化は良い傾向か？',
  '動物園は必要か不要か？'
];

// Room structure: { roomId: { users: [{id, name, session}], messages: [], turn: 0, timer: null, votes: {}, startTime: Date } }
const rooms = {};
const waitingUsers = [];

io.on('connection', (socket) => {
  const sessionId = uuidv4();
  socket.emit('sessionId', sessionId);
  console.log('User connected:', socket.id);

  // Get room list
  socket.on('getRooms', () => {
    const roomList = Object.keys(rooms)
      .filter(id => rooms[id].users.length < 2)
      .map(id => ({ 
        id, 
        userCount: rooms[id].users.length,
        createdAt: rooms[id].createdAt
      }))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);
    socket.emit('roomList', roomList);
  });

  // Create room
  socket.on('createRoom', (data) => {
    const { username } = data;
    const roomId = uuidv4().slice(0, 8).toUpperCase();
    joinRoom(socket, username, roomId, sessionId);
  });

  // Join room
  socket.on('joinRoom', (data) => {
    const { username, roomId } = data;
    joinRoom(socket, username, roomId, sessionId);
  });

  // Random matching
  socket.on('randomMatch', (data) => {
    const { username } = data;
    if (waitingUsers.length > 0) {
      const opponent = waitingUsers.shift();
      const roomId = uuidv4().slice(0, 8).toUpperCase();
      joinRoom(opponent.socket, opponent.username, roomId, opponent.sessionId);
      joinRoom(socket, username, roomId, sessionId);
    } else {
      waitingUsers.push({ socket, username, sessionId });
      socket.emit('waiting', '相手を探しています...');
    }
  });

  // Send message
  socket.on('sendMessage', (data) => {
    const { message, roomId } = data;
    const room = rooms[roomId];
    
    if (!room || room.users.length < 2) {
      return socket.emit('error', 'ルームが見つかりません or 参加者が不足しています');
    }

    if (!message || message.trim() === '') {
      return socket.emit('error', 'メッセージは空にできません');
    }

    if (message.length > 500) {
      return socket.emit('error', 'メッセージは500文字以内です');
    }

    const currentUserIndex = room.turn % 2;
    const currentUser = room.users[currentUserIndex];

    if (socket.id !== currentUser.id) {
      return socket.emit('error', 'あなたのターンではありません');
    }

    // Simple XSS protection
    const safeMessage = message
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');

    const msgObj = {
      sender: currentUser.name,
      text: safeMessage,
      time: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      userId: socket.id
    };

    room.messages.push(msgObj);
    
    // Emit to all clients in room
    io.to(roomId).emit('newMessage', msgObj);

    room.turn++;
    const nextPlayerIndex = room.turn % 2;
    
    // Clear previous timer
    if (room.timer) {
      clearTimeout(room.timer);
    }

    // Broadcast turn change
    io.to(roomId).emit('turnChange', {
      isMyTurn: nextPlayerIndex === 0,
      currentPlayer: room.users[nextPlayerIndex].name
    });

    // Start new timer
    startTurnTimer(roomId);

    // Check if battle should end (10 messages total, 5 per player)
    if (room.messages.length >= 10) {
      endBattle(roomId);
    }
  });

  // Vote
  socket.on('vote', (data) => {
    const { roomId, score } = data;
    const room = rooms[roomId];

    if (!room) {
      return socket.emit('error', 'ルームが見つかりません');
    }

    if (score < 1 || score > 5 || !Number.isInteger(score)) {
      return socket.emit('error', 'スコアは1〜5の整数です');
    }

    if (!room.votes) room.votes = {};
    room.votes[socket.id] = score;

    // When both players have voted
    if (Object.keys(room.votes).length === 2) {
      const scores = {
        [room.users[0].id]: room.votes[room.users[0].id] || 0,
        [room.users[1].id]: room.votes[room.users[1].id] || 0
      };

      const winner = scores[room.users[0].id] > scores[room.users[1].id] 
        ? room.users[0].name 
        : scores[room.users[0].id] < scores[room.users[1].id]
        ? room.users[1].name
        : '引き分け';

      const avgScore = ((scores[room.users[0].id] + scores[room.users[1].id]) / 2).toFixed(1);

      io.to(roomId).emit('battleResult', {
        winner,
        averageScore: avgScore,
        myScore: scores[room.users[0].id],
        opponentScore: scores[room.users[1].id]
      });

      // Clean up room after a delay
      setTimeout(() => {
        if (rooms[roomId]) {
          delete rooms[roomId];
        }
      }, 2000);
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);

    // Remove from waiting queue
    const waitingIndex = waitingUsers.findIndex(u => u.socket.id === socket.id);
    if (waitingIndex !== -1) {
      waitingUsers.splice(waitingIndex, 1);
    }

    // Remove from room and notify
    for (const roomId in rooms) {
      const room = rooms[roomId];
      const userIndex = room.users.findIndex(u => u.id === socket.id);

      if (userIndex !== -1) {
        room.users.splice(userIndex, 1);
        if (room.timer) {
          clearTimeout(room.timer);
        }
        io.to(roomId).emit('userLeft', '😢 相手がゲームを中断しました...');

        // Delete room after delay
        setTimeout(() => {
          if (rooms[roomId] && rooms[roomId].users.length === 0) {
            delete rooms[roomId];
          }
        }, 1000);
      }
    }
  });
});

function joinRoom(socket, username, roomId, sessionId) {
  // Validate inputs
  if (!username || username.trim() === '') {
    return socket.emit('error', 'ユーザー名が必要です');
  }

  if (username.length > 30) {
    return socket.emit('error', 'ユーザー名は30文字以内です');
  }

  // Check if room is full
  if (rooms[roomId] && rooms[roomId].users.length >= 2) {
    return socket.emit('error', 'ルームが満員です');
  }

  socket.join(roomId);
  
  if (!rooms[roomId]) {
    rooms[roomId] = { 
      users: [], 
      messages: [], 
      turn: 0, 
      timer: null, 
      votes: {},
      createdAt: Date.now()
    };
  }

  rooms[roomId].users.push({ 
    id: socket.id, 
    name: username, 
    session: sessionId 
  });

  const room = rooms[roomId];
  const otherPlayer = room.users[0].id === socket.id ? room.users[1] : room.users[0];
  
  // Notify all players in room
  io.to(roomId).emit('userJoined', {
    username: socket.id === room.users[0].id ? room.users[0].name : room.users[1].name,
    opponentUsername: otherPlayer ? otherPlayer.name : null,
    roomId: roomId,
    currentPlayerIndex: 0,
    userCount: room.users.length
  });

  // If room is now full, start battle
  if (room.users.length === 2) {
    room.turn = 0;
    const selectedTopic = DEBATE_TOPICS[Math.floor(Math.random() * DEBATE_TOPICS.length)];
    room.topic = selectedTopic;
    io.to(roomId).emit('battleStart', {
      message: '🎮 バトル開始！第1ターン開始します。60秒以内にメッセージを送ってください！',
      currentPlayerIndex: 0,
      player1: room.users[0].name,
      player2: room.users[1].name,
      topic: selectedTopic
    });
    startTurnTimer(roomId);
  }
}

function startTurnTimer(roomId) {
  const room = rooms[roomId];
  if (!room || room.messages.length >= 10) return;

  room.timer = setTimeout(() => {
    room.turn++;
    const nextPlayerIndex = room.turn % 2;

    io.to(roomId).emit('timeout', '⏰ タイムアウト！次のターンです');

    if (room.messages.length >= 10) {
      endBattle(roomId);
    } else {
      // Broadcast turn change
      io.to(roomId).emit('turnChange', {
        isMyTurn: nextPlayerIndex === 0,
        currentPlayer: room.users[nextPlayerIndex].name
      });
      startTurnTimer(roomId);
    }
  }, 60000); // 60 seconds per turn
}

function endBattle(roomId) {
  const room = rooms[roomId];
  if (!room) return;

  if (room.timer) {
    clearTimeout(room.timer);
  }

  io.to(roomId).emit('battleEnd', '🏁 バトル終了！相手のスコアを1〜5で投票してください');
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});