import api from './api';

export const sendSocketMessage = async (message: string) => {
  const response = await api.post('/send-socket-message', {
    message,
  });

  return response.data;
};