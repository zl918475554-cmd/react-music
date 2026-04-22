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
    isPaused: boolean;
}

const TRACK_HEIGHT = 32;
const TRACK_COUNT = 5;
const BASE_SPEED = 60;
const DANMAKU_SPACING = 100;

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
    const trackLastOffsetRef = useRef<Map<number, number>>(new Map());
    const pausedDanmakuRef = useRef<Set<string>>(new Set());
    const danmakuWidthRef = useRef<Map<string, number>>(new Map());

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
            const lastOffset = trackLastOffsetRef.current.get(i) ?? -Infinity;
            if (lastOffset < viewportWidth - DANMAKU_SPACING) {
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

    const handleDanmakuMouseEnter = useCallback((id: string) => {
        pausedDanmakuRef.current.add(id);
        setActiveDanmaku(prev => prev.map(d => 
            d.item.id === id ? { ...d, isPaused: true } : d
        ));
    }, []);

    const handleDanmakuMouseLeave = useCallback((id: string) => {
        pausedDanmakuRef.current.delete(id);
        setActiveDanmaku(prev => prev.map(d => 
            d.item.id === id ? { ...d, isPaused: false } : d
        ));
    }, []);

    const setDanmakuWidth = useCallback((id: string, width: number) => {
        danmakuWidthRef.current.set(id, width);
    }, []);

    useEffect(() => {
        if (!visible) {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            lastTimeRef.current = 0;
            pausedDanmakuRef.current.clear();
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
                            isPaused: false
                        }
                    ]);
                    
                    trackLastOffsetRef.current.set(trackIndex, viewportWidth);
                    
                    return prevQueue.slice(1);
                });
            }

            setActiveDanmaku(prevActive => {
                if (prevActive.length === 0) return prevActive;

                const updated: ActiveDanmaku[] = [];
                const trackOffsets = new Map<number, number>();

                for (const d of prevActive) {
                    const isPaused = pausedDanmakuRef.current.has(d.item.id);
                    let newOffset = d.currentOffset;
                    
                    if (!isPaused) {
                        newOffset = d.currentOffset - movement;
                    }

                    const danmakuWidth = danmakuWidthRef.current.get(d.item.id) ?? 100;
                    if (newOffset < -danmakuWidth - 50) {
                        continue;
                    }

                    updated.push({
                        ...d,
                        currentOffset: newOffset,
                        isPaused
                    });

                    const currentTrackOffset = trackOffsets.get(d.trackIndex) ?? -Infinity;
                    if (newOffset > currentTrackOffset) {
                        trackOffsets.set(d.trackIndex, newOffset);
                    }
                }

                trackOffsets.forEach((offset, trackIndex) => {
                    trackLastOffsetRef.current.set(trackIndex, offset);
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
                {activeDanmaku.map(({ item, trackIndex, currentOffset, isPaused }) => (
                    <div
                        key={item.id}
                        className={`${style['danmaku-item']} ${isPaused ? style['danmaku-paused'] : ''}`}
                        style={{
                            color: item.color,
                            top: `${trackIndex * TRACK_HEIGHT}px`,
                            transform: `translateX(${currentOffset}px)`,
                            fontSize: item.isEmoji ? '22px' : '15px',
                            zIndex: isPaused ? 100 : 1
                        }}
                        onMouseEnter={() => handleDanmakuMouseEnter(item.id)}
                        onMouseLeave={() => handleDanmakuMouseLeave(item.id)}
                        ref={(el) => {
                            if (el) {
                                setDanmakuWidth(item.id, el.offsetWidth);
                            }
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
