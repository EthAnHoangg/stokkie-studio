import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ChatMessage, QASession } from '../../../types';
import { answerQuestionWithContext, generateSessionTitle } from '../../../services/geminiService';
import {
  QuestionMarkCircleIcon,
  PaperAirplaneIcon,
  ClipboardDocumentIcon,
  PlusIcon,
  PhotoIcon,
  XMarkIcon,
  ChevronDownIcon
} from '../../common/icons';

interface ChatWidgetProps {
  isDark: boolean;
  isOpen: boolean;
  onToggle: () => void;
  sessions: QASession[];
  onSessionsChange: (sessions: QASession[]) => void;
  onError: (error: string | null) => void;
}

interface FileDropAreaProps {
  onFileUpload: (file: File) => void;
  disabled: boolean;
  isDark: boolean;
}

const FileDropArea: React.FC<FileDropAreaProps> = ({ onFileUpload, disabled, isDark }) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

export const ChatWidget: React.FC<ChatWidgetProps> = ({
  isDark,
  isOpen,
  onToggle,
  sessions,
  onSessionsChange,
  onError
}) => {
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachedImage, setAttachedImage] = useState<{
    file: File;
    base64: string;
    previewUrl: string;
  } | null>(null);
  const [showSessionDropdown, setShowSessionDropdown] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Set active session to first session if none selected
  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [sessions, activeSessionId]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowSessionDropdown(false);
      }
    };

    if (showSessionDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showSessionDropdown]);

  // Close widget on ESC key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onToggle();
      }
    };

    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onToggle]);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  const activeSession = sessions.find(s => s.id === activeSessionId);
  const messageCount = activeSession?.messages.length || 0;

  useEffect(() => {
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

    onSessionsChange([newSession, ...sessions]);
    setActiveSessionId(newSession.id);
    setShowSessionDropdown(false);
  };

  const updateActiveSession = (updates: Partial<QASession>) => {
    onSessionsChange(sessions.map(session =>
      session.id === activeSessionId
        ? { ...session, ...updates, updatedAt: new Date() }
        : session
    ));
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage = inputMessage.trim();
    let session = activeSession;

    if (!session) {
      createNewSession();
      session = sessions.find(s => s.id === `session-${Date.now()}`);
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
    <>
      {/* Floating chat button (always visible when not expanded) */}
      <button
        onClick={onToggle}
        className={`fixed bottom-6 right-6 z-30 w-14 h-14 rounded-full shadow-2xl shadow-indigo-500/25 transition-all duration-300 transform ${isOpen ? 'opacity-0 pointer-events-none scale-75' : 'opacity-100 scale-100 hover:scale-110'
          } ${isDark ? 'bg-gradient-to-br from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400' : 'bg-gradient-to-br from-indigo-500 to-indigo-400 hover:from-indigo-400 hover:to-indigo-300'}`}
        title="Open AI Support Chat"
      >
        <QuestionMarkCircleIcon className="w-7 h-7 text-white mx-auto" />
      </button>

      {/* Chat window */}
      {isOpen && (
        <div className={`fixed bottom-6 right-6 w-[400px] h-[600px] z-50 backdrop-blur-xl border rounded-3xl flex flex-col overflow-hidden shadow-2xl shadow-indigo-500/10 transition-all duration-300 ${isDark ? 'bg-slate-900/80 border-slate-700/50' : 'bg-white/80 border-slate-200/60'
          }`}>
          {/* Header */}
          <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'border-white/5 bg-white/5' : 'border-slate-100 bg-slate-50/50'}`}>
            {/* Session dropdown */}
            <div className="flex-1 relative" ref={dropdownRef}>
              <button
                onClick={() => setShowSessionDropdown(!showSessionDropdown)}
                className={`flex items-center gap-2 text-sm font-medium truncate max-w-[200px] px-2 py-1 rounded hover:bg-slate-700/30 transition-colors ${isDark ? 'text-slate-200' : 'text-slate-800'
                  }`}
              >
                <QuestionMarkCircleIcon className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                <span className="truncate">{activeSession?.title || 'AI Support'}</span>
                <ChevronDownIcon className={`w-4 h-4 flex-shrink-0 transition-transform ${showSessionDropdown ? 'rotate-180' : ''}`} />
              </button>

              {/* Dropdown menu */}
              {showSessionDropdown && (
                <div className={`absolute top-full left-0 mt-2 w-64 rounded-2xl shadow-xl border overflow-hidden z-50 backdrop-blur-xl ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/90 border-slate-200/60'
                  }`}>
                  <div className="max-h-48 overflow-y-auto">
                    {sessions.length === 0 ? (
                      <div className={`px-3 py-2 text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        No conversations yet
                      </div>
                    ) : (
                      sessions.map(session => (
                        <button
                          key={session.id}
                          onClick={() => {
                            setActiveSessionId(session.id);
                            setShowSessionDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700/50 transition-colors ${session.id === activeSessionId ? 'bg-indigo-600/20' : ''
                            } ${isDark ? 'text-slate-200' : 'text-slate-800'}`}
                        >
                          <div className="truncate font-medium">{session.title}</div>
                          <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                            {session.messages.length} messages
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <div className={`border-t ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
                    <button
                      onClick={createNewSession}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm font-medium hover:bg-slate-700/50 transition-colors ${isDark ? 'text-indigo-400' : 'text-indigo-600'
                        }`}
                    >
                      <PlusIcon className="w-4 h-4" />
                      New Conversation
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Close button */}
            <button
              onClick={onToggle}
              className={`p-1.5 rounded-lg hover:bg-slate-700/30 transition-colors ${isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
                }`}
              title="Close chat"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth">
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="h-full flex items-center justify-center">
                <div className="text-center max-w-xs">
                  <QuestionMarkCircleIcon className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-slate-600' : 'text-slate-400'}`} />
                  <p className={`text-sm mb-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Ask me anything about stock photography
                  </p>
                  <p className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                    SEO, composition, legal requirements, and more
                  </p>
                </div>
              </div>
            ) : (
              <>
                {activeSession.messages.map(message => (
                  <div
                    key={message.id}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-4 shadow-sm text-sm ${message.role === 'user'
                          ? 'bg-gradient-to-br from-indigo-600 to-indigo-500 text-white shadow-indigo-500/20'
                          : isDark
                            ? 'bg-slate-800/50 text-slate-200 border border-white/5'
                            : 'bg-white/60 text-slate-900 border border-slate-100'
                        }`}
                    >
                      {/* Image attachment preview */}
                      {message.imageContext && (
                        <div className="mb-2">
                          <div className="flex items-center gap-2 text-xs mb-1 opacity-80">
                            <PhotoIcon className="w-3 h-3" />
                            <span className="font-medium">{message.imageContext.fileName}</span>
                          </div>
                          <img
                            src={`data:${message.imageContext.mimeType};base64,${message.imageContext.base64}`}
                            alt="Attached"
                            className="max-w-full h-auto rounded-lg border-2 border-white/10"
                            style={{ maxHeight: '150px' }}
                          />
                        </div>
                      )}

                      {/* Message content */}
                      <div className="space-y-1">
                        {message.role === 'assistant' ? (
                          formatMessage(message.content)
                        ) : (
                          <p className="whitespace-pre-wrap">{message.content}</p>
                        )}
                      </div>

                      {/* Message footer */}
                      <div className={`flex items-center justify-between mt-2 pt-2 border-t ${message.role === 'user' ? 'border-white/10' : isDark ? 'border-slate-700/50' : 'border-slate-300'}`}>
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
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {/* Loading indicator */}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className={`rounded-2xl p-3 shadow-md ${isDark ? 'bg-slate-800/80 border border-slate-700/50' : 'bg-white border border-slate-300'}`}>
                      <div className={`flex items-center gap-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        <div className="animate-spin w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full"></div>
                        <span className="text-xs">AI is thinking...</span>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Input Area */}
          <div className={`border-t px-4 py-4 backdrop-blur-xl ${isDark ? 'border-white/5 bg-slate-900/30' : 'border-slate-100 bg-white/50'}`}>
            {/* Image attachment preview */}
            {attachedImage && (
              <div className={`mb-3 p-2 rounded-lg border ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-100 border-slate-300'}`}>
                <div className="flex items-center justify-between mb-1">
                  <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    <PhotoIcon className="w-3 h-3" />
                    <span className="font-medium truncate">{attachedImage.file.name}</span>
                  </div>
                  <button
                    onClick={removeAttachedImage}
                    className={`p-1 rounded transition-all ${isDark ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'}`}
                  >
                    <XMarkIcon className="w-3 h-3" />
                  </button>
                </div>
                <img
                  src={`data:${attachedImage.file.type};base64,${attachedImage.base64}`}
                  alt="Preview"
                  className="max-h-16 rounded border border-slate-700/50"
                />
              </div>
            )}

            {/* Message input */}
            <div className={`flex items-center gap-2 rounded-lg px-3 py-2 focus-within:border-indigo-500/50 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all ${isDark ? 'bg-slate-800/50 border border-slate-700/50' : 'bg-white border border-slate-300'}`}>
              <FileDropArea
                onFileUpload={handleFileUpload}
                disabled={isLoading}
                isDark={isDark}
              />

              <textarea
                ref={inputRef}
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                onInput={() => {
                  if (!inputRef.current) return;
                  inputRef.current.style.height = 'auto';
                  inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 80)}px`;
                }}
                placeholder="Ask anything..."
                className={`flex-1 bg-transparent border-0 resize-none focus:outline-none text-sm leading-5 max-h-[80px] py-2 ${isDark ? 'text-slate-200 placeholder-slate-500' : 'text-slate-900 placeholder-slate-500'}`}
                rows={1}
                disabled={isLoading}
              />

              <button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim() || isLoading}
                className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 ${!inputMessage.trim() || isLoading
                    ? isDark ? 'bg-slate-800 text-slate-600' : 'bg-slate-200 text-slate-400'
                    : 'bg-gradient-to-br from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/20 hover:scale-105'
                  }`}
                title="Send message"
              >
                <PaperAirplaneIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Helper text */}
            <p className={`text-xs mt-2 text-center ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
              AI can make mistakes. Double-check important information.
            </p>
          </div>
        </div>
      )}
    </>
  );
};
