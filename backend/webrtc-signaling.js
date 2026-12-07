function setupWebRTC(io) {
  io.on('connection', (socket) => {
    console.log('[WebRTC] Connected:', socket.id);

    // Leave the current room
    function leaveCurrentRoom() {
      const roomId = socket.data.roomId;

      if (!roomId) return;
      io.to(roomId).emit('hand-status', {
        userId: socket.id,
        raised: false,
      });

      if (socket.data.isScreenSharing) {
        socket.data.isScreenSharing = false;
        io.to(roomId).emit('screen-share-status', {
          userId: socket.id,
          sharing: false,
        });
      }
      socket.to(roomId).emit('user-left', socket.id);
      socket.leave(roomId);
      socket.data.roomId = null;

      console.log('[WebRTC] Left room:', roomId, socket.id);
    }

    // Check whether the sender and target belong to the same room
    function isValidTarget(roomId, targetId) {
      const members = io.sockets.adapter.rooms.get(roomId);

      return (
        socket.data.roomId === roomId &&
        members?.has(socket.id) &&
        members?.has(targetId)
      );
    }

    // Join a group call room
    socket.on('join-room', (roomId) => {
      if (typeof roomId !== 'string' || !roomId.trim()) {
        console.log('[WebRTC] Invalid room ID:', roomId);
        return;
      }

      // Avoid joining the same room twice
      if (socket.data.roomId === roomId) return;

      // Leave any previous room first
      leaveCurrentRoom();

      // Get participants already in this room
      const existingMembers =
        io.sockets.adapter.rooms.get(roomId);

      const existingUsers = existingMembers
        ? Array.from(existingMembers)
        : [];

      socket.join(roomId);
      socket.data.roomId = roomId;

      console.log(
        `[WebRTC] ${socket.id} joined ${roomId}. Existing users:`,
        existingUsers
      );

      // Send existing participants only to the new user
      socket.emit('existing-users', existingUsers);
      existingUsers.forEach((userId) => {
        const participantSocket = io.sockets.sockets.get(userId);

        if (participantSocket?.data.isScreenSharing) {
          socket.emit('screen-share-status', {
            userId,
            sharing: true,
          });
        }
      });

      // Notify existing participants about the new user
      socket.to(roomId).emit('user-joined', socket.id);
    });

    // Send an offer to one specific participant
    socket.on('offer', ({ roomId, targetId, offer } = {}) => {
      if (!targetId || !offer || !isValidTarget(roomId, targetId)) {
        console.log('[WebRTC] Invalid offer target');
        return;
      }

      console.log(
        '[WebRTC] Offer:',
        socket.id,
        '->',
        targetId
      );

      io.to(targetId).emit('offer', {
        from: socket.id,
        offer,
      });
    });

    // Send an answer to the participant who created the offer
    socket.on('answer', ({ roomId, targetId, answer } = {}) => {
      if (!targetId || !answer || !isValidTarget(roomId, targetId)) {
        console.log('[WebRTC] Invalid answer target');
        return;
      }

      console.log(
        '[WebRTC] Answer:',
        socket.id,
        '->',
        targetId
      );

      io.to(targetId).emit('answer', {
        from: socket.id,
        answer,
      });
    });

    // Send an ICE candidate to one specific participant
    socket.on(
      'ice-candidate',
      ({ roomId, targetId, candidate } = {}) => {
        if (
          !targetId ||
          !candidate ||
          !isValidTarget(roomId, targetId)
        ) {
          console.log('[WebRTC] Invalid ICE candidate target');
          return;
        }

        io.to(targetId).emit('ice-candidate', {
          from: socket.id,
          candidate,
        });
      }
    );

    // Leave the current room
    socket.on('leave-room', () => {
      leaveCurrentRoom();
    });

    // Handle unexpected disconnection
    socket.on('disconnect', (reason) => {
      leaveCurrentRoom();

      console.log(
        '[WebRTC] Disconnected:',
        socket.id,
        reason
      );
    });

    // Group chat
    socket.on('chat-message', ({ roomId, message }) => {
      if (
        socket.data.roomId !== roomId ||
        typeof message !== 'string' ||
        !message.trim()
      ) {
        return;
      }

      io.to(roomId).emit('chat-message', {
        id: `${socket.id}-${Date.now()}`,
        userId: socket.id,
        message: message.trim().slice(0, 2000),
        time: new Date().toISOString(),
      });
    });

    // Raise Hand / Lower Hand
    socket.on('raise-hand', ({ roomId, raised }) => {
      if (
        socket.data.roomId !== roomId ||
        typeof raised !== 'boolean'
      ) {
        return;
      }

      io.to(roomId).emit('hand-status', {
        userId: socket.id,
        raised,
      });
    });

    // Screen Share start / stop
    socket.on('screen-share', ({ roomId, sharing }) => {
      if (
        socket.data.roomId !== roomId ||
        typeof sharing !== 'boolean'
      ) {
        return;
      }

      socket.data.isScreenSharing = sharing;

      socket.to(roomId).emit('screen-share-status', {
        userId: socket.id,
        sharing,
      });
    });
  });
}

module.exports = setupWebRTC;