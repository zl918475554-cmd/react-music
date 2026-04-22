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

interface DanmakuState {
    id: string;
    item: DanmakuItem;
    trackIndex: number;
    currentX: number;
    width: number;
    isPaused: boolean;
    pausedX: number | null;
}

const TRACK_HEIGHT = 32;
const TRACK_COUNT = 5;
const BASE_SPEED = 60;
const DANMAKU_SPACING = 150;

function Danmaku({ visible, onToggle }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [danmakuQueue, setDanmakuQueue] = useState<DanmakuItem[]>([]);
    const [selectedColor, setSelectedColor] = useState<DanmakuColor>("#FFFFFF");
    const [selectedPosition, setSelectedPosition] = useState<DanmakuPosition>("middle");
    const [showSettings, setShowSettings] = useState(false);
    const [opacity, setOpacity] = useState(1);
    const [speed, setSpeed] = useState(5);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const animationFrameRef = useRef<number | null>(null);
    const lastTimeRef = useRef<number>(0);
    const danmakuMapRef = useRef<Map<string, { state: DanmakuState; element: HTMLDivElement }>>(new Map());
    const trackLastXRef = useRef<number[]>(new Array(TRACK_COUNT).fill(-Infinity));
    const isRunningRef = useRef(false);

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
                if (isRunningRef.current) {
                    setDanmakuQueue(prev => [...prev, danmaku]);
                }
            }, index * 3500);
        });
    }, []);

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
        let bestX = -Infinity;

        for (let i = startIndex; i < endIndex; i++) {
            const lastX = trackLastXRef.current[i] ?? -Infinity;
            if (lastX < viewportWidth - DANMAKU_SPACING) {
                bestTrack = i;
                break;
            }
            if (lastX > bestX) {
                bestX = lastX;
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

    const createAndAddDanmaku = useCallback((item: DanmakuItem, viewportWidth: number): boolean => {
        const container = containerRef.current;
        if (!container) return false;

        if (danmakuMapRef.current.has(item.id)) {
            return false;
        }

        const trackIndex = getAvailableTrack(item.position, viewportWidth);
        const initialX = viewportWidth;

        const element = document.createElement('div');
        element.className = style['danmaku-item'];
        element.style.color = item.color;
        element.style.fontSize = item.isEmoji ? '22px' : '15px';
        element.style.transform = `translate(${initialX}px, ${trackIndex * TRACK_HEIGHT}px)`;
        element.textContent = item.content;

        const state: DanmakuState = {
            id: item.id,
            item,
            trackIndex,
            currentX: initialX,
            width: 0,
            isPaused: false,
            pausedX: null
        };

        element.addEventListener('mouseenter', () => {
            const entry = danmakuMapRef.current.get(item.id);
            if (entry && !entry.state.isPaused) {
                entry.state.isPaused = true;
                entry.state.pausedX = entry.state.currentX;
                entry.element.classList.add(style['danmaku-paused']);
                entry.element.style.zIndex = '100';
            }
        });

        element.addEventListener('mouseleave', () => {
            const entry = danmakuMapRef.current.get(item.id);
            if (entry && entry.state.isPaused) {
                entry.state.isPaused = false;
                entry.state.pausedX = null;
                entry.element.classList.remove(style['danmaku-paused']);
                entry.element.style.zIndex = '1';
            }
        });

        container.appendChild(element);

        const width = element.offsetWidth;
        state.width = width;

        trackLastXRef.current[trackIndex] = initialX + width;

        danmakuMapRef.current.set(item.id, { state, element });

        return true;
    }, [getAvailableTrack]);

    const removeDanmaku = useCallback((id: string) => {
        const entry = danmakuMapRef.current.get(id);
        if (entry) {
            if (entry.element.parentNode) {
                entry.element.parentNode.removeChild(entry.element);
            }
            danmakuMapRef.current.delete(id);
        }
    }, []);

    const clearAllDanmaku = useCallback(() => {
        danmakuMapRef.current.forEach((_, id) => {
            removeDanmaku(id);
        });
        danmakuMapRef.current.clear();
        trackLastXRef.current = new Array(TRACK_COUNT).fill(-Infinity);
    }, [removeDanmaku]);

    useEffect(() => {
        if (!visible) {
            isRunningRef.current = false;
            if (animationFrameRef.current !== null) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }
            lastTimeRef.current = 0;
            clearAllDanmaku();
            setDanmakuQueue([]);
            return;
        }

        isRunningRef.current = true;

        if (danmakuQueue.length === 0) {
            addMockDanmaku();
        }

        const viewportWidth = window.innerWidth;

        const animate = (currentTime: number) => {
            if (!isRunningRef.current) return;

            if (lastTimeRef.current === 0) {
                lastTimeRef.current = currentTime;
            }

            const deltaTime = Math.min((currentTime - lastTimeRef.current) / 1000, 0.1);
            lastTimeRef.current = currentTime;

            const movement = BASE_SPEED * speed * deltaTime;

            if (danmakuQueue.length > 0) {
                setDanmakuQueue(prevQueue => {
                    if (prevQueue.length === 0 || !isRunningRef.current) return prevQueue;
                    
                    const item = prevQueue[0];
                    createAndAddDanmaku(item, viewportWidth);
                    
                    return prevQueue.slice(1);
                });
            }

            const toRemove: string[] = [];
            const trackMaxX = new Map<number, number>();

            danmakuMapRef.current.forEach(({ state, element }, id) => {
                if (!state.isPaused) {
                    state.currentX -= movement;
                    element.style.transform = `translate(${state.currentX}px, ${state.trackIndex * TRACK_HEIGHT}px)`;
                }

                const currentMax = trackMaxX.get(state.trackIndex) ?? -Infinity;
                const danmakuRight = state.currentX + state.width;
                if (danmakuRight > currentMax) {
                    trackMaxX.set(state.trackIndex, danmakuRight);
                }

                if (state.currentX < -state.width - 100) {
                    toRemove.push(id);
                }
            });

            trackMaxX.forEach((maxX, trackIndex) => {
                trackLastXRef.current[trackIndex] = maxX;
            });

            toRemove.forEach(id => {
                removeDanmaku(id);
            });

            if (isRunningRef.current) {
                animationFrameRef.current = requestAnimationFrame(animate);
            }
        };

        animationFrameRef.current = requestAnimationFrame(animate);

        return () => {
            isRunningRef.current = false;
            if (animationFrameRef.current !== null) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }
        };
    }, [visible, danmakuQueue, speed, addMockDanmaku, createAndAddDanmaku, clearAllDanmaku, removeDanmaku]);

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
            />
            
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
