import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ChatMessage, QASession } from '../types';
import { answerQuestionWithContext, generateSessionTitle } from '../services/geminiService';
import { 
  ChatBubbleIcon, 
  QuestionMarkCircleIcon, 
  PaperAirplaneIcon, 
  ClipboardDocumentIcon, 
  PlusIcon,
  PhotoIcon,
  XMarkIcon
} from './icons';

interface QASupportProps {
  onError: (error: string | null) => void;
}

interface FileDropAreaProps {
  onFileUpload: (file: File) => void;
  disabled: boolean;
}

const FileDropArea: React.FC<FileDropAreaProps> = ({ onFileUpload, disabled }) => {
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
          ${isDragOver ? 'border-blue-400 bg-blue-500/10' : 'border-slate-600 bg-slate-800/50'}
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-500 hover:bg-blue-500/10'}
        `}
        title={isDragOver ? 'Drop image here' : 'Click to attach image'}
      >
        <PhotoIcon className="w-5 h-5 text-slate-400" />
      </button>
    </div>
  );
};

export const QASupport: React.FC<QASupportProps> = ({ onError }) => {
  const [sessions, setSessions] = useState<QASession[]>([]);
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

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [sessions, activeSessionId]);

  // Helper function to convert file to base64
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
    
    // If we're deleting the active session, switch to another one or clear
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

    // Create new session if none exists
    if (!session) {
      createNewSession();
      session = getActiveSession();
      if (!session) return;
    }

    // Create user message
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

    // Add user message to session
    const updatedMessages = [...session.messages, userChatMessage];
    updateActiveSession({ messages: updatedMessages });

    // Clear input and attachment
    setInputMessage('');
    removeAttachedImage();
    setIsLoading(true);

    try {
      // Generate session title if this is the first message
      if (session.messages.length === 0) {
        try {
          const title = await generateSessionTitle(userMessage);
          updateActiveSession({ title });
        } catch (error) {
          console.warn('Failed to generate session title:', error);
        }
      }

      // Get AI response with retrieved context
      const { answer, retrievedContext } = await answerQuestionWithContext(
        userMessage,
        updatedMessages.slice(0, -1),
        userChatMessage.imageContext
      );

      // Create assistant message, include retrieved context
      const assistantMessage: ChatMessage = {
        id: `msg-${Date.now()}-ai`,
        role: 'assistant',
        content: answer,
        timestamp: new Date(),
        retrievedContext
      };

      // Add assistant message to session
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

      // Add error message as assistant response
      const errorAssistantMessage: ChatMessage = {
        id: `msg-${Date.now()}-error`,
        role: 'assistant',
        content: errorMessage,
        timestamp: new Date()
      };

      updateActiveSession({ 
        messages: [...updatedMessages, errorAssistantMessage] 
      });

      onError(null); // Clear any existing errors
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
    // Process the content line by line for proper markdown rendering
    const lines = content.split('\n');
    const elements: React.ReactElement[] = [];
    let listItems: string[] = [];
    
    const flushListItems = () => {
      if (listItems.length > 0) {
        elements.push(
          <ul key={`list-${elements.length}`} className="list-disc list-inside ml-4 space-y-1 my-2">
            {listItems.map((item, idx) => (
              <li key={idx} className="text-slate-200">{item}</li>
            ))}
          </ul>
        );
        listItems = [];
      }
    };

    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      // Handle empty lines
      if (trimmedLine === '') {
        flushListItems();
        elements.push(<div key={`br-${index}`} className="h-3" />);
        return;
      }
      
      // Handle headers
      if (trimmedLine.startsWith('## ')) {
        flushListItems();
        elements.push(
          <h3 key={index} className="text-lg font-semibold text-cyan-300 mt-4 mb-2">
            {trimmedLine.slice(3)}
          </h3>
        );
        return;
      }
      
      if (trimmedLine.startsWith('### ')) {
        flushListItems();
        elements.push(
          <h4 key={index} className="text-md font-medium text-blue-300 mt-3 mb-1">
            {trimmedLine.slice(4)}
          </h4>
        );
        return;
      }
      
      // Handle list items
      if (trimmedLine.startsWith('- ')) {
        listItems.push(trimmedLine.slice(2));
        return;
      }
      
      // Flush any pending list items before adding other content
      flushListItems();
      
      // Handle bold text and inline formatting
      const formatInlineText = (text: string) => {
        // Handle **bold** text
        const boldRegex = /\*\*(.*?)\*\*/g;
        const parts = text.split(boldRegex);
        
        return parts.map((part, partIndex) => {
          if (partIndex % 2 === 1) {
            return <strong key={partIndex} className="font-semibold text-slate-100">{part}</strong>;
          }
          return part;
        });
      };
      
      // Regular paragraph
      elements.push(
        <p key={index} className="text-slate-200 mb-1 leading-relaxed">
          {formatInlineText(trimmedLine)}
        </p>
      );
    });
    
    // Flush any remaining list items
    flushListItems();
    
    return <div className="space-y-1">{elements}</div>;
  };

  return (
    <div className="flex h-[calc(100vh-180px)] min-h-[600px] bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-lg overflow-hidden">
      {/* Sidebar - Session List */}
      <div className="w-80 min-w-[320px] bg-slate-900/50 border-r border-slate-700/80 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-700/80">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
              <QuestionMarkCircleIcon className="w-5 h-5 text-cyan-400" />
              AI Support
            </h2>
            <button
              onClick={createNewSession}
              className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              title="New Conversation"
            >
              <PlusIcon className="w-4 h-4" />
            </button>
          </div>
          <p className="text-sm text-slate-400">
            Get expert help with stock photography, SEO, legal requirements, and more.
          </p>
        </div>

        {/* Session List */}
        <div className="flex-1 overflow-y-auto p-2 max-h-[calc(100vh-300px)]">
          {sessions.length === 0 ? (
            <div className="text-center py-8">
              <ChatBubbleIcon className="w-12 h-12 mx-auto mb-3 text-slate-500" />
              <p className="text-slate-400 text-sm">No conversations yet</p>
              <p className="text-slate-500 text-xs mt-1">Start a new chat to get help</p>
            </div>
          ) : (
            sessions.map(session => (
              <div
                key={session.id}
                className={`relative group rounded-lg mb-2 transition-all ${
                  session.id === activeSessionId
                    ? 'bg-blue-600/20 border border-blue-500/50'
                    : 'bg-slate-800/50 hover:bg-slate-700/50 border border-transparent'
                }`}
              >
                <button
                  onClick={() => setActiveSessionId(session.id)}
                  className="w-full text-left p-3 pr-10"
                >
                  <h3 className="font-medium text-slate-200 text-sm truncate">
                    {session.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {session.messages.length} messages
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {session.updatedAt.toLocaleDateString()}
                  </p>
                </button>
                {/* Delete button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteSession(session.id);
                  }}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-red-500/20 rounded text-slate-400 hover:text-red-400"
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
      <div className="flex-1 flex flex-col">
        {activeSessionId ? (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
              {getActiveSession()?.messages.map(message => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg p-4 ${
                      message.role === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800/80 text-slate-200 border border-slate-700/50'
                    }`}
                  >
                    {/* Image attachment preview */}
                    {message.imageContext && (
                      <div className="mb-3">
                        <div className="flex items-center gap-2 text-xs text-slate-300 mb-2">
                          <PhotoIcon className="w-4 h-4" />
                          {message.imageContext.fileName}
                        </div>
                        <img
                          src={`data:${message.imageContext.mimeType};base64,${message.imageContext.base64}`}
                          alt="Attached"
                          className="max-w-full h-auto rounded border border-slate-600"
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
                              <summary className="text-xs text-slate-400 cursor-pointer">Sources (retrieved context)</summary>
                              <div className="mt-2 space-y-2">
                                {message.retrievedContext.map((src, i) => (
                                  <blockquote key={i} className="text-[12px] text-slate-300 bg-slate-900/60 border border-slate-700/60 rounded p-2">
                                    <pre className="whitespace-pre-wrap text-[12px] leading-snug">{src}</pre>
                                  </blockquote>
                                ))}
                              </div>
                            </details>
                          )}
                        </>
                      ) : (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      )}
                    </div>

                    {/* Message actions */}
                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-600/50">
                      <span className="text-xs text-slate-400">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                      {message.role === 'assistant' && (
                        <button
                          onClick={() => copyToClipboard(message.content)}
                          className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1"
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
                  <div className="bg-slate-800/80 border border-slate-700/50 rounded-lg p-4 max-w-[80%]">
                    <div className="flex items-center gap-2 text-slate-400">
                      <div className="animate-spin w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full"></div>
                      Thinking...
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t border-slate-700/80 p-4">
              {/* Image attachment preview */}
              {attachedImage && (
                <div className="mb-3 p-3 bg-slate-800/50 rounded-lg border border-slate-600/50">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-sm text-slate-300">
                      <PhotoIcon className="w-4 h-4" />
                      {attachedImage.file.name}
                    </div>
                    <button
                      onClick={removeAttachedImage}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      <XMarkIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <img
                    src={attachedImage.previewUrl}
                    alt="Preview"
                    className="max-h-20 rounded border border-slate-600"
                  />
                </div>
              )}

              {/* Removed standalone upload area; using compact icon inside input pill */}

              {/* Message input (Gemini-like pill UI) */}
              <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-700 rounded-full px-3 py-2">
                {/* Left: Attach (small icon) */}
                <div className="shrink-0">
                  <FileDropArea 
                    onFileUpload={handleFileUpload}
                    disabled={isLoading}
                  />
                </div>
                {/* Removed Tools label per design update */}
                {/* Input */}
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
                  placeholder="Ask a question..."
                  className="flex-1 bg-transparent border-0 text-slate-200 placeholder-slate-500 resize-none focus:outline-none px-2 leading-6 max-h-[120px]"
                  rows={1}
                  disabled={isLoading}
                />
                {/* Right: Send (circular) */}
                <button
                  onClick={handleSendMessage}
                  disabled={!inputMessage.trim() || isLoading}
                  className="h-10 w-10 rounded-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors"
                  title="Send"
                >
                  <PaperAirplaneIcon className="w-4 h-4" />
                </button>
              </div>

              {/* Helper text */}
              <p className="text-[11px] text-slate-500 mt-2 text-center sm:text-left">
                AI can make mistakes, so double‑check it
              </p>
            </div>
          </>
        ) : (
          /* Welcome Screen */
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center max-w-md">
              <QuestionMarkCircleIcon className="w-16 h-16 mx-auto mb-4 text-cyan-400" />
              <h3 className="text-xl font-semibold text-slate-200 mb-2">
                VisionCraft AI Assistant
              </h3>
              <p className="text-slate-400 mb-6">
                Get expert guidance on stock photography success. Ask about image composition, 
                SEO optimization, legal requirements, market trends, and technical techniques.
              </p>
              <button
                onClick={createNewSession}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2 mx-auto"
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
