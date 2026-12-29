import React, { useEffect, useState, useRef } from 'react';
import { auth, db } from '../../../services/firestoreShim';
import { collection, onSnapshot, addDoc, serverTimestamp, orderBy, query, doc, setDoc } from '../../../services/firestoreShim';
import { 
  MoreVertical, 
  Mic, 
  Send, 
  Paperclip, 
  Smile,
  Download
} from 'lucide-react';
import ChatModal from './ChatModal';
import { useThreadPreviews, markReadWith, previewLine } from '../../../hooks/useChatPreviews';
import UserModal from './UserModal';
import VoiceNote from '../../Common/VoiceNote';
import { mediaUrlOf, fileNameOf, fileSizeOf } from '../../../utils/chatMedia';
import { downloadFile } from '../../../utils/downloadFile';
import ChatImage from '../../Common/ChatImage';
import './Messages.css';
import { resolveFileUrl } from '../../../utils/fileUrl';
import Paged from '../../Common/Paged';

// Render a presence timestamp (Firestore Timestamp, ISO string, millis, or Date)
// the WhatsApp way: "Online" / "Last seen Xm ago".
function fmtLastSeen(ts) {
  let d = null;
  if (ts?.toDate) d = ts.toDate();
  else if (typeof ts === 'string') d = new Date(ts);
  else if (typeof ts === 'number') d = new Date(ts);
  else if (ts instanceof Date) d = ts;
  if (!d || isNaN(d.getTime())) return 'Offline';
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'Online';
  if (diff < 3600000) return `Last seen ${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `Last seen today at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  return `Last seen ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

/** Time for today's messages, the date for older ones. */
function chatTime(ts) {
  const d = new Date(ts);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function TherapistMessages() {
  const [therapists, setTherapists] = useState([]);
  const [selectedTherapist, setSelectedTherapist] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [audioChunks, setAudioChunks] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [selectedUserForModal, setSelectedUserForModal] = useState(null);
  const [modalMode, setModalMode] = useState(''); // 'view' or 'manage'
  const [peerPresence, setPeerPresence] = useState(null); // { online, lastSeen }
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const presenceUnsubRef = useRef(null);
  const currentUser = auth.currentUser;
  const [tab, setTab] = useState('clients');
  const [chatClient, setChatClient] = useState(null);
  const { rows, refresh } = useThreadPreviews(currentUser?.uid);
  const matches = (name) => String(name || '').toLowerCase().includes(searchQuery.toLowerCase());
  const clientChats = rows.filter((r) => r.channel === 'therapy');
  const staffChat = Object.fromEntries(rows.filter((r) => r.channel === 'staff').map((r) => [r.userId, r]));
  const unreadBadge = (n) => (n > 0 ? <span className="conversation-unread" aria-label={`${n} unread`}>{n}</span> : null);
  const lastId = messages[messages.length - 1]?.id;
  const peerId = selectedTherapist?.uid || selectedTherapist?.id;
  useEffect(() => {
    if (lastId && peerId) markReadWith(peerId).then(refresh);
  }, [lastId, peerId, refresh]);

  useEffect(() => {
    const u = auth.currentUser;
    if (!u) return;

    // Fetch all therapists
    const therapistsCol = collection(db, 'therapists');
    const therapistsUnsub = onSnapshot(therapistsCol, (snap) => {
      const therapistsData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      // Filter out the current user — therapist docs are keyed by `id` (the user
      // id); `uid` is usually absent, so check both or the logged-in therapist sees
      // (and can chat) themselves.
      const filteredTherapists = therapistsData
        .filter(t => (t.id || t.uid) !== u.uid)
        .sort((a, b) => String(a.name || a.fullName || '').localeCompare(String(b.name || b.fullName || '')));
      setTherapists(filteredTherapists);
      
      // Don't auto-select any therapist - let user choose
    });

    return () => {
      therapistsUnsub();
    };
  }, []);

  // ── Own presence: heartbeat every 25s while the tab is open (keeps the
  // backend's 40s "online" window alive), offline on unmount/unload ──
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const presenceRef = doc(db, 'userPresence', uid);
    const beat = () => setDoc(presenceRef, { online: true, lastSeen: serverTimestamp() }, { merge: true });
    beat();
    const hb = setInterval(beat, 25000);
    const handleUnload = () => setDoc(presenceRef, { online: false, lastSeen: serverTimestamp() }, { merge: true });
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      clearInterval(hb);
      window.removeEventListener('beforeunload', handleUnload);
      setDoc(presenceRef, { online: false, lastSeen: serverTimestamp() }, { merge: true });
    };
  }, []);

  // ── Subscribe to the selected peer's presence ──
  useEffect(() => {
    presenceUnsubRef.current?.();
    setPeerPresence(null);
    const peerId = selectedTherapist?.uid || selectedTherapist?.id;
    if (!peerId) return;
    presenceUnsubRef.current = onSnapshot(doc(db, 'userPresence', peerId), snap => {
      setPeerPresence(snap.exists() ? snap.data() : null);
    });
    return () => presenceUnsubRef.current?.();
  }, [selectedTherapist]);

  useEffect(() => {
    if (!selectedTherapist) return;

    // Fetch messages for selected therapist
    const chatPath = getChatPath(selectedTherapist);
    const messagesCol = collection(db, chatPath);
    const q = query(messagesCol, orderBy('createdAt', 'asc'));
    
    const messagesUnsub = onSnapshot(q, (snap) => {
      const messagesData = snap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setMessages(messagesData);
    });

    return () => {
      messagesUnsub();
    };
  }, [selectedTherapist, currentUser?.uid]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Close emoji picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };

    if (showEmojiPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showEmojiPicker]);

  const getChatPath = (therapist) => {
    // The therapists list exposes `id`; `uid` is the Firestore-era name and is
    // undefined here. Using it built ".../{me}_undefined/messages", so the pair
    // endpoint rejected every read and write with "Invalid value for 'userB'".
    const peerId = therapist?.uid || therapist?.id;
    const sortedUids = [currentUser.uid, peerId].sort();
    return `therapist_chats/${sortedUids[0]}_${sortedUids[1]}/messages`;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleTherapistSelect = (therapist) => {
    // Only change therapist if selecting a different one
    if (selectedTherapist?.id !== therapist.id) {
      setSelectedTherapist(therapist);
      setMessages([]); // Clear messages only when switching to different therapist
    }
    setDropdownOpen(null); // Close dropdown when selecting therapist
  };

  const toggleDropdown = (therapistId, event) => {
    event.stopPropagation();
    setDropdownOpen(dropdownOpen === therapistId ? null : therapistId);
  };

  const handleManageUser = (therapist) => {
    setSelectedUserForModal(therapist);
    setModalMode('manage');
    setShowUserModal(true);
    setDropdownOpen(null);
  };

  const handleViewProfile = (therapist) => {
    setSelectedUserForModal(therapist);
    setModalMode('view');
    setShowUserModal(true);
    setDropdownOpen(null);
  };

  const closeUserModal = () => {
    setShowUserModal(false);
    setSelectedUserForModal(null);
    setModalMode('');
  };

  const sendMessage = async (content, type = 'text') => {
    if (!selectedTherapist || (!content && type === 'text')) return;

    try {
      const messageData = {
        content,
        type, // text, image, document, audio
        from: currentUser.uid,
        fromName: currentUser.displayName || 'Therapist',
        to: selectedTherapist.uid || selectedTherapist.id,
        toName: selectedTherapist.name,
        createdAt: serverTimestamp(),
        read: false
      };

      const chatPath = getChatPath(selectedTherapist);
      const messagesCol = collection(db, chatPath);
      await addDoc(messagesCol, messageData);
      setNewMessage('');
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const handleSendText = (e) => {
    e.preventDefault();
    if (newMessage.trim()) {
      sendMessage(newMessage.trim(), 'text');
    }
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const fileType = file.type.startsWith('image/') ? 'image' : 'document';
      sendMessage({
        name: file.name,
        url: e.target.result,
        size: file.size,
        type: file.type
      }, fileType);
    };
    reader.readAsDataURL(file);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      const chunks = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = (e) => {
          sendMessage({
            url: e.target.result,
            duration: Math.round((Date.now() - recorder.startTime) / 1000),
            type: 'audio/webm'
          }, 'audio');
        };
        reader.readAsDataURL(audioBlob);
      };
      
      recorder.startTime = Date.now();

      setMediaRecorder(recorder);
      setAudioChunks(chunks);
      recorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
      mediaRecorder.stream.getTracks().forEach(track => track.stop());
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return 'Today';
    if (diffDays === 2) return 'Yesterday';
    if (diffDays <= 7) return date.toLocaleDateString([], { weekday: 'short' });
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const filteredTherapists = therapists.filter(therapist =>
    matches(therapist.name)
  );



  const renderMessage = (message) => {
    const isOwnMessage = message.from === currentUser.uid;
    
    return (
      <div key={message.id} className={`message ${isOwnMessage ? 'sent' : 'received'}`}>
        {!isOwnMessage && (
          <div className="message-avatar">
            {selectedTherapist?.photoURL ? (
              <img src={resolveFileUrl(selectedTherapist.photoURL)} alt={selectedTherapist.name} />
            ) : (
              <div className="avatar-placeholder">{selectedTherapist?.name?.charAt(0) || 'T'}</div>
            )}
          </div>
        )}
        
        <div className="message-content">
          {message.type === 'text' && (
            <div className="message-text">
              {typeof message.content === 'string' ? message.content : message.text}
            </div>
          )}

          {message.type === 'image' && (
            <div className="message-image">
              <ChatImage src={mediaUrlOf(message)} name={fileNameOf(message)} />
            </div>
          )}

          {(message.type === 'document' || message.type === 'file') && (
            <a
              className="message-document"
              href={mediaUrlOf(message)}
              target="_blank"
              rel="noopener noreferrer"
              title={`Download ${fileNameOf(message)}`}
              onClick={(e) => {
                // `download` is ignored cross-origin, so the plain link did
                // nothing. Fetch the bytes and save them instead.
                e.preventDefault();
                downloadFile(mediaUrlOf(message), fileNameOf(message));
              }}
            >
              <Download size={20} className="file-lead-icon" />
              <span className="file-name">{fileNameOf(message)}</span>
              {fileSizeOf(message) && <small className="file-size">{fileSizeOf(message)}</small>}
            </a>
          )}

          {message.type === 'audio' && (
            <VoiceNote
              src={mediaUrlOf(message)}
              mimeType={message.content?.type}
              duration={message.content?.duration}
              isOwn={isOwnMessage}
            />
          )}
          
          <div className="message-time">{formatTime(message.createdAt)}</div>
        </div>
      </div>
    );
  };

  return (
    <div className={`staff-messaging-container${selectedTherapist ? ' staff-messaging-container--open' : ''}`}>

      {/* Middle Panel - Conversation List */}
      <div className="conversations-panel">
        <div className="conversations-header">
          <h2>Messages</h2>
          <div className="conversation-tabs">
            <button type="button" className={`tab ${tab === 'clients' ? 'active' : ''}`} onClick={() => setTab('clients')}>Clients {clientChats.length}</button>
            <button type="button" className={`tab ${tab === 'staff' ? 'active' : ''}`} onClick={() => setTab('staff')}>Staff {therapists.length}</button>
            <button type="button" className={`tab ${tab === 'archive' ? 'active' : ''}`} onClick={() => setTab('archive')}>Archive 0</button>
          </div>
        </div>

        <div className="search-container">
          <input
            type="text"
            placeholder={tab === 'clients' ? 'Search clients...' : 'Search staff members...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="conversations-list">
          {tab === 'archive' && <p className="conversation-empty">No archived chats</p>}
          {tab === 'clients' && clientChats.length === 0 && <p className="conversation-empty">Clients assigned to you will appear here.</p>}
          {tab === 'staff' && filteredTherapists.length === 0 && <p className="conversation-empty">No other staff found</p>}
          {tab === 'clients' && <Paged items={clientChats.filter((c) => matches(c.name))}>{(list) => list.map((c) => (
            <div
              key={c.userId}
              role="button"
              tabIndex={0}
              className="conversation-item"
              onClick={() => setChatClient({ id: c.userId, name: c.name, photoURL: c.avatarUrl })}
              onKeyDown={(e) => { if (e.key === 'Enter') setChatClient({ id: c.userId, name: c.name, photoURL: c.avatarUrl }); }}
            >
              <div className="conversation-avatar">
                {c.avatarUrl ? <img src={resolveFileUrl(c.avatarUrl)} alt={c.name} /> : <div className="avatar-placeholder">{String(c.name || 'C').charAt(0)}</div>}
              </div>
              <div className="conversation-info">
                <div className="conversation-header">
                  <h4 className="conversation-name">{c.name}</h4>
                  <div className="conversation-meta">
                    {c.timestamp && <span className="conversation-time">{chatTime(c.timestamp)}</span>}
                    {unreadBadge(c.unread)}
                  </div>
                </div>
                <p className="conversation-preview">{c.timestamp ? previewLine(c, currentUser?.uid) : 'Click to start chatting'}</p>
              </div>
            </div>
          ))}</Paged>}
          {tab === 'staff' && <Paged items={filteredTherapists}>{(filteredTherapists) => filteredTherapists.map((therapist) => (
            <div
              key={therapist.id}
              className={`conversation-item ${selectedTherapist?.id === therapist.id ? 'active' : ''}`}
              onClick={() => handleTherapistSelect(therapist)}
            >
              <div className="conversation-avatar">
                {therapist.photoURL ? (
                  <img src={resolveFileUrl(therapist.photoURL)} alt={therapist.name} />
                ) : (
                  <div className="avatar-placeholder">{therapist.name.charAt(0)}</div>
                )}
              </div>
              
              <div className="conversation-info">
                <div className="conversation-header">
                  <h4 className="conversation-name">{therapist.name}</h4>
                  <div className="conversation-meta">
                    {staffChat[therapist.id]?.timestamp && <span className="conversation-time">{chatTime(staffChat[therapist.id].timestamp)}</span>}
                    {unreadBadge(staffChat[therapist.id]?.unread)}
                    <button
                      className="more-options-button"
                      onClick={(e) => toggleDropdown(therapist.id, e)}
                    >
                      <MoreVertical size={16} />
                    </button>
                  </div>
                </div>
                <p className="conversation-preview">{staffChat[therapist.id]?.timestamp ? previewLine(staffChat[therapist.id], currentUser?.uid) : 'Click to start chatting'}</p>
              </div>

              {/* Dropdown menu */}
              {dropdownOpen === therapist.id && (
                <div className="dropdown-menu" onClick={(e) => e.stopPropagation()}>
                  {currentUser?.uid === 'vnZRxohz5Xg3HFCKqvFMxfVIiI72' ? ( // Check if current user is admin (Vanessa)
                    <button 
                      className="dropdown-item"
                      onClick={() => handleManageUser(therapist)}
                    >
                      Manage User
                    </button>
                  ) : (
                    <button 
                      className="dropdown-item"
                      onClick={() => handleViewProfile(therapist)}
                    >
                      View Profile
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}</Paged>}
        </div>
      </div>

      {chatClient && <ChatModal target={chatClient} type="client" onClose={() => { setChatClient(null); refresh(); }} />}

      {/* Right Panel - Chat Window */}
      <div className="chat-panel">
        {selectedTherapist ? (
          <>
            <div className="chat-header">
              <div className="chat-user-info">
                <button type="button" className="dm-back" onClick={() => setSelectedTherapist(null)} aria-label="Back to the list">‹</button>
                <div className="chat-avatar">
                  {selectedTherapist.photoURL ? (
                    <img src={resolveFileUrl(selectedTherapist.photoURL)} alt={selectedTherapist.name} />
                  ) : (
                    <div className="avatar-placeholder">{selectedTherapist.name.charAt(0)}</div>
                  )}
                </div>
                <div className="chat-details">
                  <h3 className="chat-name">{selectedTherapist.name}</h3>
                  {(() => {
                    const isOnline = peerPresence?.online === true;
                    const label = peerPresence ? (isOnline ? 'Online' : fmtLastSeen(peerPresence.lastSeen)) : (selectedTherapist.type || 'Offline');
                    return (
                      <p className="chat-role" style={{ color: isOnline ? '#16a34a' : '#94a3b8', fontWeight: 600 }}>
                        {isOnline ? '● Online' : label}
                      </p>
                    );
                  })()}
                </div>
              </div>
              
              <div className="chat-actions">
                <button className="action-button">
                  <MoreVertical size={20} />
                </button>
              </div>
            </div>

            <div className="chat-messages">
              {messages.length === 0 ? (
                <div className="empty-chat">
                  <div className="empty-icon">💬</div>
                  <h3>Start a conversation</h3>
                  <p>Send the first message to begin chatting with {selectedTherapist.name}</p>
                </div>
              ) : (
                messages.map(renderMessage)
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="chat-input">
              <form onSubmit={handleSendText} className="message-form">
                <button
                  type="button"
                  className="attachment-button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip size={20} />
                </button>
                
                <input
                  type="text"
                  placeholder="Type your message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="message-input"
                />
                
                <button
                  type="button"
                  className="emoji-button"
                  onClick={() => {
                    console.log('Emoji button clicked, current state:', showEmojiPicker);
                    setShowEmojiPicker(!showEmojiPicker);
                  }}
                >
                  <Smile size={20} />
                </button>
                
                {showEmojiPicker && (
                  <div className="emoji-picker" ref={emojiPickerRef}>
                    {console.log('Rendering emoji picker, showEmojiPicker:', showEmojiPicker)}
                    {['😊', '😂', '❤️', '👍', '🎉', '🔥', '😎', '🤔', '😢', '😡', '👋', '💪', '✨', '🌟', '💯', '🙏'].map((emoji) => (
                      <button
                        key={emoji}
                        className="emoji-item"
                        onClick={() => {
                          setNewMessage(prev => prev + emoji);
                          setShowEmojiPicker(false);
                        }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
                
                <button
                  type="button"
                  className={`record-button ${isRecording ? 'recording' : ''}`}
                  onClick={isRecording ? stopRecording : startRecording}
                >
                  <Mic size={20} />
                </button>
                
                <button type="submit" className="send-button" disabled={!newMessage.trim()}>
                  <Send size={20} />
                </button>
              </form>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,.doc,.docx,.txt"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
            </div>
          </>
        ) : (
          <div className="no-chat-selected">
            <div className="no-chat-icon">💬</div>
            <h3>Select a conversation</h3>
            <p>Choose someone from the list to start chatting</p>
          </div>
        )}

        {/* User Modal */}
        {showUserModal && selectedUserForModal && (
          <UserModal
            user={selectedUserForModal}
            mode={modalMode}
            onClose={closeUserModal}
            isAdmin={currentUser?.uid === 'vnZRxohz5Xg3HFCKqvFMxfVIiI72'}
          />
        )}
      </div>
    </div>
  );
}

