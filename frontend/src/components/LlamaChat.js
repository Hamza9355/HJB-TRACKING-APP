import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  Paper,
  TextField,
  IconButton,
  Typography,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Alert,
  Divider,
  Avatar
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import PersonIcon from '@mui/icons-material/Person';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export default function LlamaChat({ context = {} }) {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async () => {
    if (!inputValue.trim()) return;

    // Ajouter le message utilisateur
    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setLoading(true);

    try {
      const response = await axios.post(`${API_URL}/llama/chat`, {
        message: inputValue,
        context
      });

      if (response.data.success) {
        const botMessage = {
          id: Date.now() + 1,
          type: 'bot',
          content: response.data.response,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, botMessage]);
      } else {
        throw new Error(response.data.error || 'Erreur lors du traitement');
      }
    } catch (error) {
      const errorMessage = {
        id: Date.now() + 1,
        type: 'bot',
        content: `Erreur: ${error.response?.data?.error || error.message}`,
        isError: true,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', maxHeight: '600px' }}>
      {/* Messages Container */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          p: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          backgroundColor: '#f5f5f5',
          borderRadius: '8px 8px 0 0'
        }}
      >
        {messages.length === 0 && (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: '#999'
            }}
          >
            <SmartToyIcon sx={{ fontSize: 60, mb: 2 }} />
            <Typography variant="body1">
              Assistant IA Llama - Posez vos questions
            </Typography>
            <Typography variant="caption" sx={{ mt: 1 }}>
              Expertise: Maintenance, Optimisation, Performance
            </Typography>
          </Box>
        )}

        {messages.map((msg) => (
          <Box
            key={msg.id}
            sx={{
              display: 'flex',
              justifyContent: msg.type === 'user' ? 'flex-end' : 'flex-start',
              alignItems: 'flex-end',
              gap: 1
            }}
          >
            {msg.type === 'bot' && (
              <Avatar sx={{ bgcolor: '#667eea', width: 32, height: 32 }}>
                <SmartToyIcon sx={{ fontSize: 20 }} />
              </Avatar>
            )}

            <Paper
              sx={{
                maxWidth: '70%',
                p: 2,
                backgroundColor: msg.type === 'user' ? '#667eea' : msg.isError ? '#ffebee' : '#fff',
                color: msg.type === 'user' ? '#fff' : '#000',
                borderRadius: '12px',
                wordBreak: 'break-word'
              }}
            >
              <Typography variant="body2">
                {msg.content}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  display: 'block',
                  mt: 1,
                  opacity: 0.7,
                  textAlign: msg.type === 'user' ? 'right' : 'left'
                }}
              >
                {msg.timestamp.toLocaleTimeString()}
              </Typography>
            </Paper>

            {msg.type === 'user' && (
              <Avatar sx={{ bgcolor: '#764ba2', width: 32, height: 32 }}>
                <PersonIcon sx={{ fontSize: 20 }} />
              </Avatar>
            )}
          </Box>
        ))}

        {loading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Avatar sx={{ bgcolor: '#667eea', width: 32, height: 32 }}>
              <SmartToyIcon sx={{ fontSize: 20 }} />
            </Avatar>
            <Box sx={{ display: 'flex', gap: 0.5, p: 2 }}>
              <CircularProgress size={20} />
              <Typography variant="caption">Assistant réfléchit...</Typography>
            </Box>
          </Box>
        )}

        <div ref={messagesEndRef} />
      </Box>

      <Divider />

      {/* Input Area */}
      <Box sx={{ p: 2, backgroundColor: '#fff', borderRadius: '0 0 8px 8px' }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField
            fullWidth
            multiline
            maxRows={3}
            placeholder="Posez votre question..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={loading}
            variant="outlined"
            size="small"
          />
          <IconButton
            onClick={sendMessage}
            disabled={loading || !inputValue.trim()}
            sx={{
              backgroundColor: '#667eea',
              color: '#fff',
              '&:hover': { backgroundColor: '#764ba2' },
              '&:disabled': { backgroundColor: '#ccc' }
            }}
          >
            {loading ? <CircularProgress size={24} /> : <SendIcon />}
          </IconButton>
        </Box>

        {/* Quick actions */}
        <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
          <Chip
            label="État de santé"
            variant="outlined"
            size="small"
            onClick={() => setInputValue('Quel est l\'état de santé générale de ma flotte?')}
            disabled={loading}
          />
          <Chip
            label="Maintenance requise"
            variant="outlined"
            size="small"
            onClick={() => setInputValue('Quels véhicules nécessitent une maintenance?')}
            disabled={loading}
          />
          <Chip
            label="Optimisation gains"
            variant="outlined"
            size="small"
            onClick={() => setInputValue('Comment optimiser mes gains?')}
            disabled={loading}
          />
        </Box>
      </Box>
    </Box>
  );
}
