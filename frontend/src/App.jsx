import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { 
  Bot, User, Send, Plus, Trash2, LogOut, Sparkles, 
  ThumbsUp, ThumbsDown, AlertCircle, Wrench, Calculator, 
  CloudSun, Database, Globe, Clock, CheckCircle2,
  Paperclip, X, Copy, Mic, MicOff, Check, Shield, Users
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
  const [currentView, setCurrentView] = useState('chat');
  const [memorySummary, setMemorySummary] = useState(user?.memory_summary || '');
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminUserCount, setAdminUserCount] = useState(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState('');
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [actionItems, setActionItems] = useState(null);
  const [feedbackStates, setFeedbackStates] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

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

  useEffect(() => {
    if (currentView === 'admin' && token) {
      setAdminLoading(true);
      fetch(`${API_BASE}/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      .then(res => res.json())
      .then(data => {
        setAdminUsers(data.users || []);
        setAdminUserCount(data.count ?? null);
        setAdminLoading(false);
      })
      .catch(err => { console.error(err); setAdminLoading(false); });
    }
  }, [currentView, token]);

  useEffect(() => {
    if (currentView === 'profile' && token) {
      fetch(`${API_BASE}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      .then(res => res.json())
      .then(data => {
        if (data.user) {
          setUser(data.user);
          localStorage.setItem('user_data', JSON.stringify(data.user));
          setMemorySummary(data.user.memory_summary || '');
        }
      })
      .catch(err => console.error(err));
    }
  }, [currentView, token]);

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
    if ((!textToSend.trim() && !selectedFile) || isLoading) return;

    const userMessage = {
      id: 'temp-' + Date.now(),
      sender: 'user',
      content: textToSend + (selectedFile ? `\n\n*(Uploading attachment: ${selectedFile.name}...)*` : ''),
      tools_used: [],
      action_required: null
    };

    setMessages(prev => [...prev, userMessage]);
    if (!customMsg) setInputValue('');
    setIsLoading(true);

    try {
      let attachmentsData = null;
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        
        const uploadRes = await fetch(`${API_BASE}/upload`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData
        });
        
        if (!uploadRes.ok) {
           if(uploadRes.status === 401) { handleLogout(); return; }
           throw new Error("Failed to upload file");
        }
        const uploadData = await uploadRes.json();
        attachmentsData = [uploadData];
        setSelectedFile(null);
      }

      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          thread_id: activeThreadId,
          message: textToSend,
          attachments: attachmentsData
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

  const handleCopyText = (messageId, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(messageId);
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  const handleSaveMemorySummary = async () => {
    setIsSavingMemory(true);
    try {
      const res = await fetch(`${API_BASE}/user/memory`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ memory_summary: memorySummary })
      });
      if (res.ok) {
        const data = await res.json();
        const updatedUser = { ...user, memory_summary: data.memory_summary };
        setUser(updatedUser);
        localStorage.setItem('user_data', JSON.stringify(updatedUser));
        alert('Memory summary saved successfully!');
      } else {
        alert('Failed to save memory summary.');
      }
    } catch (err) {
      console.error(err);
      alert('Error saving memory summary.');
    } finally {
      setIsSavingMemory(false);
    }
  };

  const toggleListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert("Speech recognition is not supported in this browser. Try Google Chrome.");
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onstart = () => setIsListening(true);
    
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInputValue(prev => prev + (prev ? ' ' : '') + transcript);
    };
    
    recognition.onerror = (event) => {
      console.error("Speech recognition error", event.error);
      setIsListening(false);
    };
    
    recognition.onend = () => setIsListening(false);
    
    recognitionRef.current = recognition;
    recognition.start();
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
            <div style={{ padding: '10px 14px', background: 'rgba(244,63,94,0.15)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: 8, color: 'var(--accent-rose)', fontSize: '0.85rem', marginBottom: 16 }}>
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

        <button onClick={() => { setCurrentView('chat'); handleCreateThread(); }} className="new-chat-btn">
          <Plus size={18} />
          New Conversation
        </button>

        {user?.username === 'admin' && (
          <button 
            onClick={() => setCurrentView('admin')} 
            className={`new-chat-btn ${currentView === 'admin' ? 'active-admin' : ''}`}
            style={{ 
              marginTop: '10px', 
              background: currentView === 'admin' ? 'var(--accent-teal)' : 'var(--surface-hover)',
              borderColor: currentView === 'admin' ? 'var(--accent-teal)' : 'var(--border-color)',
              color: currentView === 'admin' ? 'white' : 'var(--text-primary)'
            }}
          >
            <Shield size={18} />
            Admin Portal
          </button>
        )}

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
              className={`thread-item ${thread.id === activeThreadId && currentView === 'chat' ? 'active' : ''}`}
              onClick={() => { setActiveThreadId(thread.id); setCurrentView('chat'); }}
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
          <div className="user-info" onClick={() => setCurrentView('profile')} style={{ cursor: 'pointer' }} title="View Profile">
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
        {currentView === 'admin' ? (
          <div className="admin-portal" style={{ padding: '40px', height: '100%', overflowY: 'auto' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '32px' }}>
              <div style={{ width: 52, height: 52, borderRadius: '14px', background: 'linear-gradient(135deg, var(--accent-teal), #0ea5e9)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(20,184,166,0.3)' }}>
                <Shield size={28} color="white" />
              </div>
              <div>
                <h1 style={{ fontSize: '1.7rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Admin Dashboard</h1>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Manage and monitor all registered users</p>
              </div>
            </div>

            {/* Stats Card */}
            <div style={{ display: 'flex', gap: '20px', marginBottom: '32px', flexWrap: 'wrap' }}>
              <div style={{ background: 'linear-gradient(135deg, rgba(20,184,166,0.15), rgba(20,184,166,0.05))', border: '1px solid rgba(20,184,166,0.3)', padding: '24px 32px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '20px', minWidth: '220px' }}>
                <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'rgba(20,184,166,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={24} color="var(--accent-teal)" />
                </div>
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Users</div>
                  <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                    {adminLoading ? '...' : (adminUserCount ?? adminUsers.length)}
                  </div>
                </div>
              </div>
            </div>

            {/* Users Table */}
            <div style={{ background: 'var(--surface-hover)', borderRadius: '16px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
              <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Users size={18} color="var(--accent-teal)" />
                <span style={{ fontWeight: 600, fontSize: '1rem' }}>Registered Users</span>
              </div>
              {adminLoading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                      <th style={{ padding: '12px 24px', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, borderBottom: '1px solid var(--border-color)' }}>#</th>
                      <th style={{ padding: '12px 24px', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, borderBottom: '1px solid var(--border-color)' }}>Username</th>
                      <th style={{ padding: '12px 24px', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, borderBottom: '1px solid var(--border-color)' }}>Full Name</th>
                      <th style={{ padding: '12px 24px', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, borderBottom: '1px solid var(--border-color)' }}>Joined On</th>
                      <th style={{ padding: '12px 24px', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, borderBottom: '1px solid var(--border-color)' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminUsers.map((u, idx) => {
                      const isOnline = u.last_seen && (Date.now() / 1000 - u.last_seen) < 300; // 5 mins
                      return (
                      <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <td style={{ padding: '14px 24px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>{idx + 1}</td>
                        <td style={{ padding: '14px 24px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent-teal), #0ea5e9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 700, color: 'white', flexShrink: 0 }}>
                              {(u.username || 'U')[0].toUpperCase()}
                            </div>
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{u.username}</span>
                            {u.username === 'admin' && (
                              <span style={{ fontSize: '0.7rem', padding: '2px 8px', background: 'rgba(20,184,166,0.2)', color: 'var(--accent-teal)', borderRadius: '20px', fontWeight: 600 }}>ADMIN</span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '14px 24px', color: 'var(--text-secondary)' }}>{u.full_name || '—'}</td>
                        <td style={{ padding: '14px 24px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                          {u.created_at ? new Date(u.created_at * 1000).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                        </td>
                        <td style={{ padding: '14px 24px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: isOnline ? '#10b981' : '#ef4444', boxShadow: isOnline ? '0 0 8px rgba(16, 185, 129, 0.4)' : 'none' }}></span>
                            <span style={{ fontSize: '0.8rem', color: isOnline ? '#10b981' : '#ef4444', fontWeight: 500 }}>{isOnline ? 'Online' : 'Offline'}</span>
                          </div>
                        </td>
                      </tr>
                    )})}
                    {adminUsers.length === 0 && (
                      <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>No users found.</td></tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : currentView === 'profile' ? (
          <div className="profile-portal" style={{ padding: '40px', height: '100%', overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '32px' }}>
              <div style={{ width: 52, height: 52, borderRadius: '14px', background: 'linear-gradient(135deg, var(--accent-purple), #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(139,92,246,0.3)' }}>
                <User size={28} color="white" />
              </div>
              <div>
                <h1 style={{ fontSize: '1.7rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>User Profile</h1>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Manage your personal data and memory summary</p>
              </div>
            </div>
            
            <div style={{ background: 'var(--surface-hover)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '32px', marginBottom: '32px' }}>
              <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ width: 100, height: 100, borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent-purple), #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem', fontWeight: 700, color: 'white', flexShrink: 0 }}>
                  {(user?.full_name || user?.username || 'U')[0].toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 600, margin: '0 0 8px 0', color: 'var(--text-primary)' }}>{user?.full_name || user?.username}</h2>
                  <p style={{ margin: '0 0 4px 0', color: 'var(--text-muted)' }}><strong>Username:</strong> {user?.username}</p>
                  {user?.created_at && <p style={{ margin: '0', color: 'var(--text-muted)' }}><strong>Joined:</strong> {new Date(user.created_at * 1000).toLocaleDateString()}</p>}
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--surface-hover)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '32px' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, margin: '0 0 16px 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Database size={20} color="var(--accent-purple)" />
                Memory Summary
              </h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '20px', lineHeight: 1.5 }}>
                Provide a summary about yourself (e.g., hobbies, interests, preferences). The AI will use this memory to personalize its responses and better assist you.
              </p>
              <textarea
                value={memorySummary}
                onChange={(e) => setMemorySummary(e.target.value)}
                placeholder="E.g., I love hiking, my favorite color is blue, I'm a software developer..."
                style={{
                  width: '100%',
                  minHeight: '150px',
                  padding: '16px',
                  background: 'var(--bg-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                  fontSize: '0.95rem',
                  lineHeight: 1.5,
                  resize: 'vertical',
                  marginBottom: '20px',
                  fontFamily: 'inherit'
                }}
              />
              <button
                onClick={handleSaveMemorySummary}
                disabled={isSavingMemory}
                style={{
                  background: 'var(--accent-purple)',
                  color: 'white',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  fontWeight: 600,
                  cursor: isSavingMemory ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'opacity 0.2s'
                }}
              >
                {isSavingMemory ? 'Saving...' : 'Save Memory Summary'}
              </button>
            </div>
          </div>
        ) : (
          <>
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
                      <button 
                        className="feedback-btn"
                        onClick={() => handleCopyText(msg.id, msg.content)}
                        title="Copy to clipboard"
                      >
                        {copiedId === msg.id ? <Check size={14} color="var(--accent-teal)" /> : <Copy size={14} />}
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
          {selectedFile && (
            <div className="file-preview-pill" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', background: 'var(--surface-hover)', borderRadius: '16px', marginBottom: '10px', width: 'fit-content', fontSize: '0.85rem', color: 'var(--text-secondary)', border: '1px solid var(--border-color)' }}>
              <Paperclip size={14} />
              <span style={{ maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{selectedFile.name}</span>
              <button onClick={() => setSelectedFile(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '2px', display: 'flex', outline: 'none' }} title="Remove file"><X size={14}/></button>
            </div>
          )}
          <div className="input-box">
            <input 
              type="file" 
              id="file-upload" 
              style={{ display: 'none' }} 
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setSelectedFile(e.target.files[0]);
                }
                e.target.value = null; // reset so same file can be selected again
              }}
              accept="image/*,.pdf,.txt,.md,.csv"
            />
            <button 
              className="attach-btn" 
              onClick={() => document.getElementById('file-upload').click()}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'color 0.2s ease', outline: 'none' }}
              title="Attach File (Images, PDF, Text)"
            >
              <Paperclip size={20} />
            </button>
            <button 
              className={`mic-btn ${isListening ? 'listening' : ''}`}
              onClick={toggleListening}
              style={{ background: 'transparent', border: 'none', color: isListening ? 'var(--accent-rose)' : 'var(--text-muted)', cursor: 'pointer', padding: '10px 5px 10px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s ease', outline: 'none', animation: isListening ? 'pulse 1.5s infinite' : 'none' }}
              title="Voice Typing"
            >
              {isListening ? <Mic size={20} /> : <MicOff size={20} />}
            </button>
            <textarea 
              className="chat-input"
              rows={1}
              placeholder="Ask a question, calculate math, or attach a file..."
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
              disabled={(!inputValue.trim() && !selectedFile) || isLoading}
              className="send-btn"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
        </>
        )}
      </main>
    </div>
  );
}
