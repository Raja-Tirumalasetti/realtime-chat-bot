import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { 
  Bot, User, Send, Plus, Trash2, LogOut, Sparkles, 
  ThumbsUp, ThumbsDown, AlertCircle, Wrench, Calculator, 
  CloudSun, Database, Globe, Clock, CheckCircle2 
} from 'lucide-react';

const API_BASE = '/api';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('access_token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user_data') || 'null'));
  
  // Auth Form State
  const [isLoginView, setIsLoginView] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authError, setAuthError] = useState('');
  
  // App State
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState('');
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [actionItems, setActionItems] = useState(null);
  const [feedbackStates, setFeedbackStates] = useState({});

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  useEffect(() => {
    if (token) {
      fetchThreads();
    }
  }, [token]);

  useEffect(() => {
    if (token && activeThreadId) {
      fetchMessages(activeThreadId);
    }
  }, [activeThreadId, token]);

  // Auth API Handlers
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = isLoginView ? `${API_BASE}/auth/login` : `${API_BASE}/auth/register`;
    const payload = isLoginView ? { username, password } : { username, password, full_name: fullName };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Authentication failed');
      }
      
      setToken(data.access_token);
      setUser(data.user);
      localStorage.setItem('access_token', data.access_token);
      localStorage.setItem('user_data', JSON.stringify(data.user));
      
      if (data.default_thread_id) {
        setActiveThreadId(data.default_thread_id);
      }
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_data');
  };

  // Threads API Handlers
  const fetchThreads = async () => {
    try {
      const res = await fetch(`${API_BASE}/threads`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.status === 401) { handleLogout(); return; }
      const data = await res.json();
      if (data.threads) {
        setThreads(data.threads);
        if (data.threads.length > 0 && !activeThreadId) {
          setActiveThreadId(data.threads[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch threads:', err);
    }
  };

  const handleCreateThread = async () => {
    try {
      const res = await fetch(`${API_BASE}/threads`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ title: 'New Conversation' })
      });
      const data = await res.json();
      if (data.thread) {
        setThreads([data.thread, ...threads]);
        setActiveThreadId(data.thread.id);
        setMessages([]);
        setActionItems(null);
      }
    } catch (err) {
      console.error('Failed to create thread:', err);
    }
  };

  const handleDeleteThread = async (e, threadId) => {
    e.stopPropagation();
    try {
      await fetch(`${API_BASE}/threads/${threadId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const updated = threads.filter(t => t.id !== threadId);
      setThreads(updated);
      if (activeThreadId === threadId) {
        if (updated.length > 0) {
          setActiveThreadId(updated[0].id);
        } else {
          handleCreateThread();
        }
      }
    } catch (err) {
      console.error('Failed to delete thread:', err);
    }
  };

  const fetchMessages = async (threadId) => {
    try {
      const res = await fetch(`${API_BASE}/history/${threadId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.status === 401) { handleLogout(); return; }
      const data = await res.json();
      if (data.messages) {
        setMessages(data.messages);
        // Check if any message has action required
        const lastActionMsg = data.messages.filter(m => m.action_required).pop();
        if (lastActionMsg) {
          setActionItems(lastActionMsg.action_required);
        } else {
          setActionItems(null);
        }
      }
    } catch (err) {
      console.error('Failed to fetch messages:', err);
    }
  };

  // Send Message Handler
  const handleSendMessage = async (customMsg = null) => {
    const textToSend = customMsg || inputValue;
    if (!textToSend.trim() || isLoading) return;

    const userMessage = {
      id: 'temp-' + Date.now(),
      sender: 'user',
      content: textToSend,
      tools_used: [],
      action_required: null
    };

    setMessages(prev => [...prev, userMessage]);
    if (!customMsg) setInputValue('');
    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          thread_id: activeThreadId,
          message: textToSend
        })
      });
      if (res.status === 401) { handleLogout(); return; }
      const data = await res.json();
      if (data.message) {
        setMessages(prev => [...prev, data.message]);
        if (data.message.action_required) {
          setActionItems(data.message.action_required);
        }
        fetchThreads(); // Refresh thread list to update title
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Feedback Handler (Thumbs Up / Down)
  const handleFeedback = async (messageId, rating, userPrompt) => {
    setFeedbackStates(prev => ({ ...prev, [messageId]: rating }));

    try {
      const res = await fetch(`${API_BASE}/feedback`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message_id: messageId,
          thread_id: activeThreadId,
          rating,
          user_prompt: userPrompt
        })
      });
      const data = await res.json();
      
      // If Thumbs Down was clicked, re-fetch thread messages to display regenerated response
      if (rating === 'thumbs_down' && data.status === 'regenerated') {
        fetchMessages(activeThreadId);
      }
    } catch (err) {
      console.error('Feedback submission failed:', err);
    }
  };

  const renderToolIcon = (toolName) => {
    switch (toolName) {
      case 'calculator': return <Calculator size={13} />;
      case 'weather': return <CloudSun size={13} />;
      case 'personal_kb': return <Database size={13} />;
      case 'web_search': return <Globe size={13} />;
      case 'date_time': return <Clock size={13} />;
      default: return <Wrench size={13} />;
    }
  };

  // Unauthenticated Auth Screen
  if (!token) {
    return (
      <div className="auth-overlay">
        <div className="auth-card">
          <div className="auth-header">
            <div className="brand-icon" style={{ margin: '0 auto 16px auto', width: 48, height: 48 }}>
              <Bot size={28} />
            </div>
            <h2 className="auth-title">{isLoginView ? 'Welcome Back' : 'Create Account'}</h2>
            <p className="auth-subtitle">AI Personal Assistant Chatbot | OpenRouter & LangGraph</p>
          </div>

          {authError && (
            <div style={{ padding: '10px 14px', background: 'rgba(244,63,94,0.15)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: 8, color: '#fda4af', fontSize: '0.85rem', marginBottom: 16 }}>
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="auth-form">
            {!isLoginView && (
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. Raja Tirumalasetti"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Username</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Enter username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="auth-submit-btn">
              {isLoginView ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <p className="auth-toggle-text">
            {isLoginView ? "Don't have an account?" : "Already have an account?"}
            <span className="auth-toggle-link" onClick={() => { setIsLoginView(!isLoginView); setAuthError(''); }}>
              {isLoginView ? 'Register' : 'Login'}
            </span>
          </p>
        </div>
      </div>
    );
  }

  // Main Application UI
  return (
    <div className="app-layout">
      {/* Left Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand-badge">
            <div className="brand-icon">
              <Bot size={20} />
            </div>
            <span className="brand-text">Personal AI</span>
          </div>
          <div className="status-badge">
            <span className="status-dot"></span>
            Online
          </div>
        </div>

        <button onClick={handleCreateThread} className="new-chat-btn">
          <Plus size={18} />
          New Conversation
        </button>

        {actionItems && (
          <div className="action-card">
            <div className="action-card-header">
              <AlertCircle size={16} />
              {actionItems.title || 'Action Required'}
            </div>
            <p className="action-card-text">
              {actionItems.message || 'Please provide required personal information details.'}
            </p>
          </div>
        )}

        <div className="sidebar-section">
          <div className="section-title">Chat History</div>
        </div>

        <div className="thread-list">
          {threads.map(thread => (
            <div 
              key={thread.id}
              className={`thread-item ${thread.id === activeThreadId ? 'active' : ''}`}
              onClick={() => setActiveThreadId(thread.id)}
            >
              <span className="thread-title">{thread.title || 'Conversation'}</span>
              <button 
                className="delete-thread-btn"
                onClick={(e) => handleDeleteThread(e, thread.id)}
                title="Delete thread"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="user-profile-footer">
          <div className="user-info">
            <div className="user-avatar">
              {(user?.full_name || user?.username || 'U')[0].toUpperCase()}
            </div>
            <div className="user-details">
              <span className="user-name">{user?.full_name || user?.username}</span>
              <span className="user-role">GenAI Workspace</span>
            </div>
          </div>
          <button onClick={handleLogout} className="logout-btn" title="Sign Out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* Main Chat Stream Container */}
      <main className="chat-container">
        <header className="chat-header">
          <div className="chat-header-title">
            {threads.find(t => t.id === activeThreadId)?.title || 'AI Personal Assistant Chat'}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Model: OpenRouter (Gemini / GPT)
          </div>
        </header>

        <div className="messages-feed">
          {messages.length === 0 ? (
            <div className="welcome-screen">
              <div className="welcome-icon">
                <Sparkles size={32} color="white" />
              </div>
              <h1 className="welcome-title">How can I assist you today?</h1>
              <p className="welcome-subtitle">
                I am your personal AI assistant. Ask me questions about creator Raja Tirumalasetti, 
                perform calculations, fetch live weather, or search the web!
              </p>

              <div className="suggestion-chips">
                <div className="chip" onClick={() => handleSendMessage("What is your creator's name?")}>
                  💡 <strong>Creator Info</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
                    "What is your creator's name?"
                  </div>
                </div>

                <div className="chip" onClick={() => handleSendMessage("Calculate 256 × 45")}>
                  🧮 <strong>Math Calculator</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
                    "Calculate 256 × 45"
                  </div>
                </div>

                <div className="chip" onClick={() => handleSendMessage("What's the weather in Hyderabad?")}>
                  ⛅ <strong>Live Weather</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
                    "What's the weather in Hyderabad?"
                  </div>
                </div>

                <div className="chip" onClick={() => handleSendMessage("What is your creator's favorite movie?")}>
                  ❓ <strong>Check Missing Info</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>
                    "What is creator's favorite movie?"
                  </div>
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg, index) => (
              <div key={msg.id || index} className={`message-row ${msg.sender}`}>
                <div className={`message-avatar ${msg.sender}`}>
                  {msg.sender === 'user' ? <User size={20} /> : <Bot size={20} />}
                </div>

                <div className="message-content-wrapper">
                  {/* Tool execution badges */}
                  {msg.tools_used && msg.tools_used.length > 0 && (
                    <div className="tool-pills">
                      {msg.tools_used.map((tool, tIdx) => (
                        <div key={tIdx} className="tool-pill">
                          {renderToolIcon(tool)}
                          <span>Tool: {tool}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="message-bubble">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>

                  {/* Feedback action buttons for AI responses */}
                  {msg.sender === 'assistant' && (
                    <div className="message-actions">
                      <button 
                        className={`feedback-btn ${feedbackStates[msg.id] === 'thumbs_up' ? 'active-up' : ''}`}
                        onClick={() => handleFeedback(msg.id, 'thumbs_up', null)}
                        title="Good response"
                      >
                        <ThumbsUp size={14} />
                      </button>
                      <button 
                        className={`feedback-btn ${feedbackStates[msg.id] === 'thumbs_down' ? 'active-down' : ''}`}
                        onClick={() => {
                          const lastUserMsg = messages.slice(0, index).reverse().find(m => m.sender === 'user');
                          handleFeedback(msg.id, 'thumbs_down', lastUserMsg?.content);
                        }}
                        title="Bad response (Retry)"
                      >
                        <ThumbsDown size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="message-row assistant">
              <div className="message-avatar assistant">
                <Bot size={20} />
              </div>
              <div className="message-bubble" style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)' }}>
                <Sparkles size={16} className="animate-spin" /> Thinking & processing tool pipeline...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Controls */}
        <div className="input-container">
          <div className="input-box">
            <textarea 
              className="chat-input"
              rows={1}
              placeholder="Ask a question, calculate math, check weather or KB..."
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
            />
            <button 
              onClick={() => handleSendMessage()} 
              disabled={!inputValue.trim() || isLoading}
              className="send-btn"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
