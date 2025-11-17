import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ChatMessage, QASession } from '../../types';
import { answerQuestionWithContext, generateSessionTitle } from '../../services/geminiService';
import { 
  ChatBubbleIcon, 
  QuestionMarkCircleIcon, 
  PaperAirplaneIcon, 
  ClipboardDocumentIcon, 
  PlusIcon,
  PhotoIcon,
  XMarkIcon
} from '../common/icons';
import { useTheme } from '../../contexts/ThemeContext';
import { getComponentStyles } from '../../constants/design-system';
import { kvGet, kvSet } from '../../utils/idb';

interface QASupportProps {
  onError: (error: string | null) => void;
  sessions?: QASession[];
  onSessionsChange?: (sessions: QASession[]) => void;
}

interface FileDropAreaProps {
  onFileUpload: (file: File) => void;
  disabled: boolean;
}

const FileDropArea: React.FC<FileDropAreaProps> = ({ onFileUpload, disabled }) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onFileUpload(file);
    }
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
    
    if (disabled) return;
    
    const file = event.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      onFileUpload(file);
    }
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  return (
    <div className="relative">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled}
      />
      <button
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => !disabled && fileInputRef.current?.click()}
        disabled={disabled}
        className={`
          p-2 rounded-lg cursor-pointer transition-all border
          ${isDragOver ? 'border-indigo-400 bg-indigo-500/10' : isDark ? 'border-slate-600/50 bg-slate-800/50' : 'border-slate-300 bg-slate-100'}
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-indigo-500 hover:bg-indigo-500/10'}
        `}
        title={isDragOver ? 'Drop image here' : 'Attach image'}
      >
        <PhotoIcon className={`w-5 h-5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`} />
      </button>
    </div>
  );
};

export const QASupport: React.FC<QASupportProps> = ({ onError, sessions: externalSessions, onSessionsChange }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const styles = getComponentStyles(theme);
  
  // Use local state if external state is not provided (for backward compatibility)
  const [internalSessions, setInternalSessions] = useState<QASession[]>([]);
  
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachedImage, setAttachedImage] = useState<{
    file: File;
    base64: string;
    previewUrl: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  
  // Load sessions from IndexedDB on mount (only if using internal state)
  useEffect(() => {
    if (!externalSessions) {
      const loadSessions = async () => {
        try {
          const saved = await kvGet<QASession[]>('stokkie-qa-sessions');
          if (saved) {
            // Convert date strings back to Date objects
            const sessions = saved.map((session: any) => ({
              ...session,
              createdAt: new Date(session.createdAt),
              updatedAt: new Date(session.updatedAt),
              messages: session.messages.map((msg: any) => ({
                ...msg,
                timestamp: new Date(msg.timestamp)
              }))
            }));
            setInternalSessions(sessions);
          }
        } catch (error) {
          console.error('Failed to load sessions from IndexedDB:', error);
        }
      };
      loadSessions();
    }
  }, [externalSessions]);

  // Load active session ID from IndexedDB on mount (only if using internal state)
  useEffect(() => {
    if (!externalSessions) {
      const loadActiveSessionId = async () => {
        try {
          const saved = await kvGet<string>('stokkie-qa-active-session');
          if (saved) {
            setActiveSessionId(saved);
          }
        } catch (error) {
          console.error('Failed to load active session ID from IndexedDB:', error);
        }
      };
      loadActiveSessionId();
    }
  }, [externalSessions]);
  
  // Use external sessions if provided, otherwise use internal state
  const sessions = externalSessions || internalSessions;
  
  // Create a unified setSessions function that handles both direct values and updater functions
  const setSessions = useCallback((update: QASession[] | ((prev: QASession[]) => QASession[])) => {
    const newSessions = typeof update === 'function' ? update(sessions) : update;
    if (onSessionsChange) {
      onSessionsChange(newSessions);
    } else {
      setInternalSessions(newSessions);
    }
  }, [sessions, onSessionsChange]);

  // Save to IndexedDB whenever sessions change (only if using internal state)
  useEffect(() => {
    if (!externalSessions && internalSessions.length > 0) {
      const saveSessions = async () => {
      try {
          await kvSet('stokkie-qa-sessions', internalSessions);
      } catch (error) {
          console.error('Failed to save sessions to IndexedDB:', error);
      }
      };
      saveSessions();
    }
  }, [internalSessions, externalSessions]);
  
  // Save active session ID to IndexedDB
  useEffect(() => {
    if (!externalSessions && activeSessionId) {
      const saveActiveSessionId = async () => {
      try {
          await kvSet('stokkie-qa-active-session', activeSessionId);
      } catch (error) {
          console.error('Failed to save active session ID to IndexedDB:', error);
      }
      };
      saveActiveSessionId();
    }
  }, [activeSessionId, externalSessions]);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  // Only scroll when messages change, not when sessions array reference changes
  const activeSession = sessions.find(s => s.id === activeSessionId);
  const messageCount = activeSession?.messages.length || 0;
  
  useEffect(() => {
    // Use a timeout to ensure the DOM has updated before scrolling
    const timer = setTimeout(() => {
      scrollToBottom();
    }, 50);
    return () => clearTimeout(timer);
  }, [messageCount]);

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = (error) => reject(error);
    });

  const handleFileUpload = useCallback(async (file: File) => {
    try {
      const base64 = await fileToBase64(file);
      const previewUrl = URL.createObjectURL(file);
      
      setAttachedImage({
        file,
        base64,
        previewUrl
      });
    } catch (error) {
      console.error('Failed to process image:', error);
      onError('Failed to process the attached image.');
    }
  }, [onError]);

  const removeAttachedImage = () => {
    if (attachedImage) {
      URL.revokeObjectURL(attachedImage.previewUrl);
      setAttachedImage(null);
    }
  };

  const createNewSession = () => {
    const newSession: QASession = {
      id: `session-${Date.now()}`,
      title: 'New Conversation',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
  };

  const deleteSession = (sessionId: string) => {
    setSessions(prev => prev.filter(session => session.id !== sessionId));
    
    if (activeSessionId === sessionId) {
      const remainingSessions = sessions.filter(session => session.id !== sessionId);
      setActiveSessionId(remainingSessions.length > 0 ? remainingSessions[0].id : null);
    }
  };

  const getActiveSession = () => {
    return sessions.find(session => session.id === activeSessionId);
  };

  const updateActiveSession = (updates: Partial<QASession>) => {
    setSessions(prev => prev.map(session => 
      session.id === activeSessionId 
        ? { ...session, ...updates, updatedAt: new Date() }
        : session
    ));
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage = inputMessage.trim();
    let session = getActiveSession();

    if (!session) {
      createNewSession();
      session = getActiveSession();
      if (!session) return;
    }

    const userChatMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
      imageContext: attachedImage ? {
        base64: attachedImage.base64,
        mimeType: attachedImage.file.type,
        fileName: attachedImage.file.name
      } : undefined
    };

    const updatedMessages = [...session.messages, userChatMessage];
    updateActiveSession({ messages: updatedMessages });

    setInputMessage('');
    removeAttachedImage();
    setIsLoading(true);

    try {
      if (session.messages.length === 0) {
        try {
          const title = await generateSessionTitle(userMessage);
          updateActiveSession({ title });
        } catch (error) {
          console.warn('Failed to generate session title:', error);
        }
      }

      const { answer, retrievedContext } = await answerQuestionWithContext(
        userMessage,
        updatedMessages.slice(0, -1),
        userChatMessage.imageContext
      );

      const assistantMessage: ChatMessage = {
        id: `msg-${Date.now()}-ai`,
        role: 'assistant',
        content: answer,
        timestamp: new Date(),
        retrievedContext
      };

      updateActiveSession({ 
        messages: [...updatedMessages, assistantMessage] 
      });

    } catch (error) {
      console.error('Failed to get AI response:', error);
      
      let errorMessage = 'Sorry, I encountered an error while processing your question. Please try again.';
      
      if (error instanceof Error) {
        if (error.message.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS')) {
          errorMessage = 'I apologize, but I cannot process this request due to content safety restrictions. Please rephrase your question or try a different topic related to stock photography.';
        }
      }

      const errorAssistantMessage: ChatMessage = {
        id: `msg-${Date.now()}-error`,
        role: 'assistant',
        content: errorMessage,
        timestamp: new Date()
      };

      updateActiveSession({ 
        messages: [...updatedMessages, errorAssistantMessage] 
      });

      onError(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  const formatMessage = (content: string) => {
    const lines = content.split('\n');
    const elements: React.ReactElement[] = [];
    let listItems: string[] = [];
    
    const flushListItems = () => {
      if (listItems.length > 0) {
        elements.push(
          <ul key={`list-${elements.length}`} className="list-disc list-inside ml-4 space-y-1 my-2">
            {listItems.map((item, idx) => (
              <li key={idx} className={`${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{item}</li>
            ))}
          </ul>
        );
        listItems = [];
      }
    };

    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      if (trimmedLine === '') {
        flushListItems();
        elements.push(<div key={`br-${index}`} className="h-3" />);
        return;
      }
      
      if (trimmedLine.startsWith('## ')) {
        flushListItems();
        elements.push(
          <h3 key={index} className={`text-lg font-semibold mt-4 mb-2 ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>
            {trimmedLine.slice(3)}
          </h3>
        );
        return;
      }
      
      if (trimmedLine.startsWith('### ')) {
        flushListItems();
        elements.push(
          <h4 key={index} className={`text-base font-medium mt-3 mb-1 ${isDark ? 'text-indigo-200' : 'text-indigo-700'}`}>
            {trimmedLine.slice(4)}
          </h4>
        );
        return;
      }
      
      if (trimmedLine.startsWith('- ')) {
        listItems.push(trimmedLine.slice(2));
        return;
      }
      
      flushListItems();
      
      const formatInlineText = (text: string) => {
        const boldRegex = /\*\*(.*?)\*\*/g;
        const parts = text.split(boldRegex);
        
        return parts.map((part, partIndex) => {
          if (partIndex % 2 === 1) {
            return <strong key={partIndex} className={`font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{part}</strong>;
          }
          return part;
        });
      };
      
      elements.push(
        <p key={index} className={`mb-1 leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
          {formatInlineText(trimmedLine)}
        </p>
      );
    });
    
    flushListItems();
    
    return <div className="space-y-1">{elements}</div>;
  };

  return (
    <div className={`flex h-[calc(100vh-120px)] min-h-[700px] backdrop-blur-sm rounded-xl overflow-hidden shadow-lg ${styles.card.base}`}>
      {/* Sidebar - Session List */}
      <div className={`w-80 min-w-[280px] border-r flex flex-col ${isDark ? 'bg-slate-900/50 border-slate-700/50' : 'bg-slate-50 border-slate-300'}`}>
        {/* Header */}
        <div className={`p-5 border-b ${isDark ? 'border-slate-700/50 bg-slate-900/30' : 'border-slate-200 bg-slate-100/50'}`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className={`text-lg font-semibold flex items-center gap-2 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
              <div className="w-8 h-8 rounded-lg bg-indigo-600/20 flex items-center justify-center">
                <QuestionMarkCircleIcon className="w-4 h-4 text-indigo-400" />
              </div>
              AI Support
            </h2>
            <button
              onClick={createNewSession}
              className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-all shadow-md hover:shadow-lg"
              title="New Conversation"
            >
              <PlusIcon className="w-4 h-4" />
            </button>
          </div>
          <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Expert guidance on stock photography, SEO, legal requirements, and more.
          </p>
        </div>

        {/* Session List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {sessions.length === 0 ? (
            <div className="text-center py-12">
              <div className={`w-16 h-16 mx-auto mb-3 rounded-full flex items-center justify-center ${isDark ? 'bg-slate-700/30' : 'bg-slate-200'}`}>
                <ChatBubbleIcon className="w-8 h-8 text-slate-500" />
              </div>
              <p className={`text-sm font-medium mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>No conversations yet</p>
              <p className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Click + to start chatting</p>
            </div>
          ) : (
            sessions.map(session => (
              <div
                key={session.id}
                className={`relative group rounded-lg transition-all ${
                  session.id === activeSessionId
                    ? 'bg-indigo-600/20 border-2 border-indigo-500/50 shadow-md'
                    : isDark 
                      ? 'bg-slate-800/30 hover:bg-slate-800/50 border border-slate-700/30'
                      : 'bg-slate-100 hover:bg-slate-200 border border-slate-300'
                }`}
              >
                <button
                  onClick={() => setActiveSessionId(session.id)}
                  className="w-full text-left p-3 pr-10 rounded-lg"
                >
                  <h3 className={`font-medium text-sm truncate mb-1 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                    {session.title}
                  </h3>
                  <div className={`flex items-center gap-3 text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    <span>{session.messages.length} messages</span>
                    <span>•</span>
                    <span>{session.updatedAt.toLocaleDateString()}</span>
                  </div>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm('Delete this conversation?')) {
                      deleteSession(session.id);
                    }
                  }}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 hover:bg-red-500/20 rounded-md hover:text-red-400 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}
                  title="Delete conversation"
                >
                  <XMarkIcon className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={`flex-1 flex flex-col ${isDark ? 'bg-slate-900/30' : 'bg-white/30'}`}>
        {activeSessionId ? (
          <>
            {/* Messages */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-6 pt-6 pb-4 space-y-4 scroll-smooth">
              {getActiveSession()?.messages.map(message => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl p-4 shadow-md ${
                      message.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : isDark 
                          ? 'bg-slate-800/80 text-slate-200 border border-slate-700/50'
                          : 'bg-white text-slate-900 border border-slate-300'
                    }`}
                  >
                    {/* Image attachment preview */}
                    {message.imageContext && (
                      <div className="mb-3">
                        <div className="flex items-center gap-2 text-xs mb-2 opacity-80">
                          <PhotoIcon className="w-4 h-4" />
                          <span className="font-medium">{message.imageContext.fileName}</span>
                        </div>
                        <img
                          src={`data:${message.imageContext.mimeType};base64,${message.imageContext.base64}`}
                          alt="Attached"
                          className="max-w-full h-auto rounded-lg border-2 border-white/10"
                          style={{ maxHeight: '200px' }}
                        />
                      </div>
                    )}
                    
                    {/* Message content */}
                    <div className="space-y-1">
                      {message.role === 'assistant' ? (
                        <>
                          {formatMessage(message.content)}
                          {message.retrievedContext && message.retrievedContext.length > 0 && (
                            <details className="mt-3">
                              <summary className={`text-xs cursor-pointer transition-colors ${isDark ? 'text-slate-400 hover:text-slate-300' : 'text-slate-600 hover:text-slate-800'}`}>
                                View sources ({message.retrievedContext.length})
                              </summary>
                              <div className="mt-3 space-y-2">
                                {message.retrievedContext.map((src, i) => (
                                  <div key={i} className={`text-xs rounded-lg p-3 ${isDark ? 'text-slate-300 bg-slate-900/60 border border-slate-700/50' : 'text-slate-700 bg-slate-100 border border-slate-300'}`}>
                                    <pre className="whitespace-pre-wrap text-xs leading-relaxed font-mono">{src}</pre>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </>
                      ) : (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      )}
                    </div>

                    {/* Message footer */}
                    <div className={`flex items-center justify-between mt-3 pt-2 border-t ${message.role === 'user' ? 'border-white/10' : isDark ? 'border-slate-700/50' : 'border-slate-300'}`}>
                      <span className="text-xs opacity-60">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                      {message.role === 'assistant' && (
                        <button
                          onClick={() => copyToClipboard(message.content)}
                          className="text-xs hover:opacity-100 opacity-60 flex items-center gap-1 transition-opacity"
                          title="Copy response"
                        >
                          <ClipboardDocumentIcon className="w-3 h-3" />
                          Copy
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {/* Loading indicator */}
              {isLoading && (
                <div className="flex justify-start">
                  <div className={`rounded-2xl p-4 shadow-md ${isDark ? 'bg-slate-800/80 border border-slate-700/50' : 'bg-white border border-slate-300'}`}>
                    <div className={`flex items-center gap-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      <div className="animate-spin w-5 h-5 border-2 border-indigo-400 border-t-transparent rounded-full"></div>
                      <span className="text-sm">AI is thinking...</span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className={`border-t px-6 py-4 backdrop-blur-sm ${isDark ? 'border-slate-700/50 bg-slate-900/50' : 'border-slate-200 bg-slate-100/50'}`}>
              {/* Image attachment preview */}
              {attachedImage && (
                <div className={`mb-4 p-3 rounded-lg border ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-100 border-slate-300'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className={`flex items-center gap-2 text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      <PhotoIcon className="w-4 h-4" />
                      <span className="font-medium">{attachedImage.file.name}</span>
                    </div>
                    <button
                      onClick={removeAttachedImage}
                      className={`p-1 rounded transition-all ${isDark ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'}`}
                    >
                      <XMarkIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <img
                    src={`data:${attachedImage.file.type};base64,${attachedImage.base64}`}
                    alt="Preview"
                    className="max-h-24 rounded-lg border border-slate-700/50"
                  />
                </div>
              )}

              {/* Message input */}
              <div className={`flex items-center gap-3 rounded-xl px-4 py-3 focus-within:border-indigo-500/50 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all ${isDark ? 'bg-slate-800/50 border border-slate-700/50' : 'bg-white border border-slate-300'}`}>
                <div className="flex items-center">
                  <FileDropArea 
                    onFileUpload={handleFileUpload}
                    disabled={isLoading}
                  />
                </div>
                
                <textarea
                  ref={inputRef}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  onInput={() => {
                    if (!inputRef.current) return;
                    inputRef.current.style.height = 'auto';
                    inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 120)}px`;
                  }}
                  placeholder="Ask me anything about stock photography..."
                  className={`flex-1 bg-transparent border-0 resize-none focus:outline-none leading-6 max-h-[120px] py-0.5 ${isDark ? 'text-slate-200 placeholder-slate-500' : 'text-slate-900 placeholder-slate-500'}`}
                  rows={1}
                  disabled={isLoading}
                />
                
                <div className="flex items-center">
                  <button
                    onClick={handleSendMessage}
                    disabled={!inputMessage.trim() || isLoading}
                    className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all shadow-md hover:shadow-lg"
                    title="Send message"
                  >
                    <PaperAirplaneIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Helper text */}
              <p className={`text-xs mt-3 text-center ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
                AI can make mistakes. Double-check important information.
              </p>
            </div>
            </>
          ) : (
            // Welcome Screen
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center max-w-lg">
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-indigo-600/20 flex items-center justify-center">
                  <QuestionMarkCircleIcon className="w-10 h-10 text-indigo-400" />
                </div>
                <h3 className={`text-2xl font-bold mb-3 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Stokkie Assistant
                </h3>
                <p className={`mb-6 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Get expert guidance on stock photography success. Ask about image composition, 
                  SEO optimization, legal requirements, market trends, and technical techniques.
                </p>
                <button
                  onClick={createNewSession}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-all shadow-lg hover:shadow-xl"
                >
                  <ChatBubbleIcon className="w-5 h-5" />
                  Start New Conversation
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
  );
};