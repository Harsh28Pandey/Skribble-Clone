import { Send } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { ChatMessagePayload } from '../types';

interface ChatBoxProps {
  messages: ChatMessagePayload[];
  disabled?: boolean;
  placeholder?: string;
  emptyText?: string;
  onSubmit: (text: string) => void;
}

export function ChatBox({
  messages,
  disabled = false,
  placeholder = 'Type your guess here…',
  emptyText,
  onSubmit,
}: ChatBoxProps) {
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    const trimmed = input.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setInput('');
  };

  return (
    <div className="chat-box">
      <div className="chat-messages" ref={listRef}>
        {messages.length === 0 && emptyText && (
          <p className="chat-empty">{emptyText}</p>
        )}
        {messages.map((msg, idx) => (
          <div
            key={`${msg.timestamp ?? idx}-${idx}`}
            className={[
              'chat-msg',
              `chat-msg-${msg.type}`,
              msg.guessedOnly ? 'chat-msg-guessed-only' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {msg.type === 'chat' ? (
              <>
                <span className="chat-author">{msg.playerName}:</span>{' '}
                <span className="chat-text">{msg.text}</span>
              </>
            ) : (
              <span className="chat-text">{msg.text}</span>
            )}
          </div>
        ))}
      </div>

      <form className="chat-input-form" onSubmit={handleSubmit}>
        <input
          type="text"
          maxLength={200}
          value={input}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => setInput(e.target.value)}
          className="chat-input"
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={disabled || !input.trim()}
          aria-label="Send message"
        >
          <Send size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
