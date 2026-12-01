
function setupWebRTC(io) {
  io.on('connection', (socket) => {
    console.log('[WebRTC] Connected:', socket.id);

    socket.on('join-room', (roomId) => {
      if (typeof roomId !== 'string' || !roomId.trim()) {
        console.log('[WebRTC] Invalid room ID:', roomId);
        return;
      }

      socket.join(roomId);
      socket.data.roomId = roomId;

      const members = io.sockets.adapter.rooms.get(roomId);

      console.log(
        `[WebRTC] ${socket.id} joined ${roomId}. Members: ${members?.size}`
      );

      socket.to(roomId).emit('user-joined', socket.id);
    });

    socket.on('offer', ({ roomId, offer }) => {
      console.log('[WebRTC] Offer received from:', socket.id, 'Room:', roomId);

      socket.to(roomId).emit('offer', offer);
    });

    socket.on('answer', ({ roomId, answer }) => {
      console.log('[WebRTC] Answer received from:', socket.id, 'Room:', roomId);

      socket.to(roomId).emit('answer', answer);
    });

    socket.on('ice-candidate', ({ roomId, candidate }) => {
      console.log('[WebRTC] ICE candidate from:', socket.id, 'Room:', roomId);

      socket.to(roomId).emit('ice-candidate', candidate);
    });

    socket.on('leave-room', (roomId) => {
      const room = roomId || socket.data.roomId;

      if (room) {
        socket.to(room).emit('user-left', socket.id);
        socket.leave(room);
        socket.data.roomId = null;

        console.log('[WebRTC] Left room:', room, socket.id);
      }
    });

    socket.on('disconnect', (reason) => {
      const room = socket.data.roomId;

      if (room) {
        socket.to(room).emit('user-left', socket.id);
      }

      console.log('[WebRTC] Disconnected:', socket.id, reason);
    });
  });
}

module.exports = setupWebRTC;