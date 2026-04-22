import { memo, useCallback, useEffect, useRef, useState } from 'react';
import style from './index.module.scss';
import DanmakuInput from './DanmakuInput';
import DanmakuSettings from './DanmakuSettings';
import type { DanmakuItem, DanmakuColor, DanmakuPosition } from '@/utils/danmaku';
import { createDanmaku, containsSensitiveContent, defaultEmojis } from '@/utils/danmaku';
import { Toast } from '@/components';

interface Props {
    visible: boolean;
    onToggle: () => void;
}

interface ActiveDanmaku {
    item: DanmakuItem;
    trackIndex: number;
    currentOffset: number;
    startOffset: number;
}

const TRACK_HEIGHT = 32;
const TRACK_COUNT = 5;
const BASE_SPEED = 60;
const DANMAKU_SPACING = 50;

function Danmaku({ visible, onToggle }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [danmakuQueue, setDanmakuQueue] = useState<DanmakuItem[]>([]);
    const [activeDanmaku, setActiveDanmaku] = useState<ActiveDanmaku[]>([]);
    const [selectedColor, setSelectedColor] = useState<DanmakuColor>("#FFFFFF");
    const [selectedPosition, setSelectedPosition] = useState<DanmakuPosition>("middle");
    const [showSettings, setShowSettings] = useState(false);
    const [opacity, setOpacity] = useState(1);
    const [speed, setSpeed] = useState(8);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const animationFrameRef = useRef<number>();
    const lastTimeRef = useRef<number>(0);
    const trackLastOffsetRef = useRef<number[]>(new Array(TRACK_COUNT).fill(-Infinity));

    const addMockDanmaku = useCallback(() => {
        const mockDanmakuList: DanmakuItem[] = [
            createDanmaku("这首歌太好听了！", "#FF6600", "top"),
            createDanmaku("循环播放中...", "#00FFFF"),
            createDanmaku("经典永流传", "#FF00FF"),
            createDanmaku("❤️❤️❤️", "#FF0000"),
            createDanmaku("单曲循环一整天", "#00FF00"),
            createDanmaku("节奏太棒了", "#FFFF00"),
            createDanmaku("百听不厌", "#0000FF"),
            createDanmaku("🎵🎵🎵", "#FFFFFF", "bottom"),
            createDanmaku("完美的旋律", "#FF6600", "bottom"),
            createDanmaku("这就是音乐的力量", "#00FFFF", "top"),
        ];

        mockDanmakuList.forEach((danmaku, index) => {
            setTimeout(() => {
                setDanmakuQueue(prev => [...prev, danmaku]);
            }, index * 3000);
        });
    }, []);

    useEffect(() => {
        if (visible) {
            addMockDanmaku();
        }
    }, [visible, addMockDanmaku]);

    const getAvailableTrack = useCallback((position: DanmakuPosition, viewportWidth: number): number => {
        let startIndex = 0;
        let endIndex = TRACK_COUNT;

        switch (position) {
            case "top":
                endIndex = Math.ceil(TRACK_COUNT / 3);
                break;
            case "bottom":
                startIndex = Math.floor(TRACK_COUNT * 2 / 3);
                break;
            case "middle":
            default:
                startIndex = Math.ceil(TRACK_COUNT / 3);
                endIndex = Math.floor(TRACK_COUNT * 2 / 3);
                break;
        }

        if (startIndex >= endIndex) {
            startIndex = 0;
            endIndex = TRACK_COUNT;
        }

        let bestTrack = startIndex;
        let bestOffset = -Infinity;

        for (let i = startIndex; i < endIndex; i++) {
            const lastOffset = trackLastOffsetRef.current[i];
            if (lastOffset === undefined || lastOffset < -DANMAKU_SPACING) {
                bestTrack = i;
                break;
            }
            if (lastOffset > bestOffset) {
                bestOffset = lastOffset;
                bestTrack = i;
            }
        }

        return bestTrack;
    }, []);

    const sendDanmaku = useCallback((content: string) => {
        if (!content.trim()) {
            Toast.show("弹幕内容不能为空");
            return;
        }

        if (containsSensitiveContent(content)) {
            Toast.show("弹幕内容包含敏感词，已过滤");
        }

        const danmaku = createDanmaku(content, selectedColor, selectedPosition);
        setDanmakuQueue(prev => [...prev, danmaku]);
    }, [selectedColor, selectedPosition]);

    useEffect(() => {
        if (!visible) {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            lastTimeRef.current = 0;
            return;
        }

        const viewportWidth = window.innerWidth;

        const animate = (currentTime: number) => {
            if (lastTimeRef.current === 0) {
                lastTimeRef.current = currentTime;
            }

            const deltaTime = Math.min((currentTime - lastTimeRef.current) / 1000, 0.1);
            lastTimeRef.current = currentTime;

            const movement = BASE_SPEED * speed * deltaTime;

            if (danmakuQueue.length > 0) {
                setDanmakuQueue(prevQueue => {
                    if (prevQueue.length === 0) return prevQueue;
                    
                    const item = prevQueue[0];
                    const trackIndex = getAvailableTrack(item.position, viewportWidth);
                    
                    setActiveDanmaku(prevActive => [
                        ...prevActive,
                        {
                            item,
                            trackIndex,
                            currentOffset: viewportWidth,
                            startOffset: viewportWidth
                        }
                    ]);
                    
                    trackLastOffsetRef.current[trackIndex] = viewportWidth;
                    
                    return prevQueue.slice(1);
                });
            }

            setActiveDanmaku(prevActive => {
                const updated = prevActive.map(d => ({
                    ...d,
                    currentOffset: d.currentOffset - movement
                })).filter(d => d.currentOffset > -500);

                updated.forEach(d => {
                    if (trackLastOffsetRef.current[d.trackIndex] === d.startOffset) {
                        trackLastOffsetRef.current[d.trackIndex] = d.currentOffset;
                    }
                });

                return updated;
            });

            animationFrameRef.current = requestAnimationFrame(animate);
        };

        animationFrameRef.current = requestAnimationFrame(animate);

        return () => {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
        };
    }, [visible, danmakuQueue, getAvailableTrack, speed]);

    const insertEmoji = useCallback((emoji: string) => {
        setShowEmojiPicker(false);
        return emoji;
    }, []);

    const toggleOpacity = useCallback(() => {
        setOpacity(prev => prev === 1 ? 0.5 : 1);
    }, []);

    const containerHeight = TRACK_COUNT * TRACK_HEIGHT + 60;

    return (
        <div 
            className={style['danmaku-wrapper']}
            style={{ 
                top: `-${containerHeight}px`,
                height: `${containerHeight}px`
            }}
        >
            <div 
                className={style['danmaku-container']}
                ref={containerRef}
                style={{ 
                    opacity,
                    height: `${TRACK_COUNT * TRACK_HEIGHT}px`,
                    width: '100vw',
                    left: '50%',
                    transform: 'translateX(-50%)'
                }}
            >
                {activeDanmaku.map(({ item, trackIndex, currentOffset }) => (
                    <div
                        key={item.id}
                        className={style['danmaku-item']}
                        style={{
                            color: item.color,
                            top: `${trackIndex * TRACK_HEIGHT}px`,
                            transform: `translateX(${currentOffset}px)`,
                            fontSize: item.isEmoji ? '22px' : '15px'
                        }}
                    >
                        {item.content}
                    </div>
                ))}
            </div>
            
            {visible && (
                <div className={style['danmaku-controls']}>
                    <DanmakuInput
                        onSend={sendDanmaku}
                        showEmojiPicker={showEmojiPicker}
                        onToggleEmojiPicker={() => setShowEmojiPicker(!showEmojiPicker)}
                        emojis={defaultEmojis}
                        onInsertEmoji={insertEmoji}
                    />
                    
                    <div className={style['control-buttons']}>
                        <div 
                            className={style['color-preview']}
                            style={{ backgroundColor: selectedColor }}
                            onClick={() => setShowSettings(!showSettings)}
                            title="弹幕设置"
                        />
                        
                        <div 
                            className={style['opacity-btn']}
                            onClick={toggleOpacity}
                            title={`透明度: ${opacity === 1 ? '100%' : '50%'}`}
                        >
                            {opacity === 1 ? '☀️' : '🌙'}
                        </div>

                        {showSettings && (
                            <DanmakuSettings
                                selectedColor={selectedColor}
                                selectedPosition={selectedPosition}
                                speed={speed}
                                onColorChange={setSelectedColor}
                                onPositionChange={setSelectedPosition}
                                onSpeedChange={setSpeed}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default memo(Danmaku);
