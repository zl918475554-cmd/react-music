import { useCallback, useRef, useState } from 'react';
import style from './DanmakuInput.module.scss';
import { Input, Icon, Button } from '@/components';
import classNames from 'classnames';

interface Props {
    onSend: (content: string) => void;
    showEmojiPicker: boolean;
    onToggleEmojiPicker: () => void;
    emojis: string[];
    onInsertEmoji: (emoji: string) => string;
}

function DanmakuInput({ onSend, showEmojiPicker, onToggleEmojiPicker, emojis, onInsertEmoji }: Props) {
    const [inputValue, setInputValue] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    const handleSend = useCallback(() => {
        if (inputValue.trim()) {
            onSend(inputValue.trim());
            setInputValue('');
        }
    }, [inputValue, onSend]);

    const handleInsertEmoji = useCallback((emoji: string) => {
        const newContent = inputValue + emoji;
        setInputValue(newContent);
        onInsertEmoji(emoji);
        inputRef.current?.focus();
    }, [inputValue, onInsertEmoji]);

    return (
        <div className={style['input-container']}>
            <div className={style['input-wrapper']}>
                <div 
                    className={classNames(style['emoji-btn'], showEmojiPicker && style.active)}
                    onClick={onToggleEmojiPicker}
                    title="表情"
                >
                    😊
                </div>
                
                <Input
                    className={style['danmaku-input']}
                    value={inputValue}
                    onChange={setInputValue}
                    placeholder="发送弹幕，与大家互动..."
                    maxLength={50}
                    onPressEnter={handleSend}
                />
                
                <Button
                    type="primary"
                    className={style['send-btn']}
                    onClick={handleSend}
                >
                    发送
                </Button>
            </div>

            {showEmojiPicker && (
                <div className={style['emoji-picker']}>
                    <div className={style['emoji-grid']}>
                        {emojis.map((emoji, index) => (
                            <div
                                key={index}
                                className={style['emoji-item']}
                                onClick={() => handleInsertEmoji(emoji)}
                            >
                                {emoji}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default DanmakuInput;
