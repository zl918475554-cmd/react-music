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

interface DanmakuElement {
    id: string;
    item: DanmakuItem;
    element: HTMLDivElement;
    trackIndex: number;
    currentX: number;
    width: number;
    isPaused: boolean;
}

const TRACK_HEIGHT = 32;
const TRACK_COUNT = 5;
const BASE_SPEED = 80;
const DANMAKU_SPACING = 120;

function Danmaku({ visible, onToggle }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [danmakuQueue, setDanmakuQueue] = useState<DanmakuItem[]>([]);
    const [selectedColor, setSelectedColor] = useState<DanmakuColor>("#FFFFFF");
    const [selectedPosition, setSelectedPosition] = useState<DanmakuPosition>("middle");
    const [showSettings, setShowSettings] = useState(false);
    const [opacity, setOpacity] = useState(1);
    const [speed, setSpeed] = useState(5);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const animationFrameRef = useRef<number>();
    const lastTimeRef = useRef<number>(0);
    const danmakuElementsRef = useRef<Map<string, DanmakuElement>>(new Map());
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
            }, index * 3000);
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

    const createDanmakuElement = useCallback((item: DanmakuItem, viewportWidth: number): DanmakuElement | null => {
        const container = containerRef.current;
        if (!container) return null;

        const trackIndex = getAvailableTrack(item.position, viewportWidth);
        const element = document.createElement('div');
        
        element.className = style['danmaku-item'];
        element.style.color = item.color;
        element.style.top = `${trackIndex * TRACK_HEIGHT}px`;
        element.style.fontSize = item.isEmoji ? '22px' : '15px';
        element.textContent = item.content;
        element.dataset.danmakuId = item.id;

        element.addEventListener('mouseenter', () => {
            const danmakuEl = danmakuElementsRef.current.get(item.id);
            if (danmakuEl) {
                danmakuEl.isPaused = true;
                element.classList.add(style['danmaku-paused']);
                element.style.zIndex = '100';
            }
        });

        element.addEventListener('mouseleave', () => {
            const danmakuEl = danmakuElementsRef.current.get(item.id);
            if (danmakuEl) {
                danmakuEl.isPaused = false;
                element.classList.remove(style['danmaku-paused']);
                element.style.zIndex = '1';
            }
        });

        container.appendChild(element);

        const width = element.offsetWidth;
        const initialX = viewportWidth;

        element.style.transform = `translateX(${initialX}px)`;

        trackLastXRef.current[trackIndex] = initialX + width;

        return {
            id: item.id,
            item,
            element,
            trackIndex,
            currentX: initialX,
            width,
            isPaused: false
        };
    }, [getAvailableTrack]);

    const removeDanmakuElement = useCallback((id: string) => {
        const danmakuEl = danmakuElementsRef.current.get(id);
        if (danmakuEl) {
            if (danmakuEl.element.parentNode) {
                danmakuEl.element.parentNode.removeChild(danmakuEl.element);
            }
            danmakuElementsRef.current.delete(id);
        }
    }, []);

    useEffect(() => {
        if (!visible) {
            isRunningRef.current = false;
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = undefined;
            }
            lastTimeRef.current = 0;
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
                    const newElement = createDanmakuElement(item, viewportWidth);
                    
                    if (newElement) {
                        danmakuElementsRef.current.set(item.id, newElement);
                    }
                    
                    return prevQueue.slice(1);
                });
            }

            const toRemove: string[] = [];
            const trackMaxX = new Map<number, number>();

            danmakuElementsRef.current.forEach((danmakuEl, id) => {
                if (!danmakuEl.isPaused) {
                    danmakuEl.currentX -= movement;
                    danmakuEl.element.style.transform = `translateX(${danmakuEl.currentX}px)`;
                }

                const currentMax = trackMaxX.get(danmakuEl.trackIndex) ?? -Infinity;
                const danmakuRight = danmakuEl.currentX + danmakuEl.width;
                if (danmakuRight > currentMax) {
                    trackMaxX.set(danmakuEl.trackIndex, danmakuRight);
                }

                if (danmakuEl.currentX < -danmakuEl.width - 50) {
                    toRemove.push(id);
                }
            });

            trackMaxX.forEach((maxX, trackIndex) => {
                trackLastXRef.current[trackIndex] = maxX;
            });

            toRemove.forEach(id => {
                removeDanmakuElement(id);
            });

            if (isRunningRef.current) {
                animationFrameRef.current = requestAnimationFrame(animate);
            }
        };

        animationFrameRef.current = requestAnimationFrame(animate);

        return () => {
            isRunningRef.current = false;
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = undefined;
            }
        };
    }, [visible, danmakuQueue, speed, addMockDanmaku, createDanmakuElement, removeDanmakuElement]);

    useEffect(() => {
        return () => {
            danmakuElementsRef.current.forEach((_, id) => {
                removeDanmakuElement(id);
            });
        };
    }, [removeDanmakuElement]);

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
