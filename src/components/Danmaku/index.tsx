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

interface Track {
    index: number;
    available: boolean;
    lastDanmakuEndTime: number;
}

function Danmaku({ visible, onToggle }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [danmakuList, setDanmakuList] = useState<DanmakuItem[]>([]);
    const [activeDanmakuList, setActiveDanmakuList] = useState<DanmakuItem[]>([]);
    const [tracks, setTracks] = useState<Track[]>([]);
    const [selectedColor, setSelectedColor] = useState<DanmakuColor>("#FFFFFF");
    const [selectedPosition, setSelectedPosition] = useState<DanmakuPosition>("middle");
    const [showSettings, setShowSettings] = useState(false);
    const [opacity, setOpacity] = useState(1);
    const [speed, setSpeed] = useState(8);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const animationFrameRef = useRef<number>();
    const lastTimeRef = useRef<number>(0);
    const danmakuElementsRef = useRef<Map<string, { element: HTMLDivElement; startTime: number; track: Track }>>(new Map());

    const initTracks = useCallback(() => {
        const container = containerRef.current;
        if (!container) return;

        const trackHeight = 36;
        const containerHeight = container.clientHeight;
        const trackCount = Math.floor(containerHeight / trackHeight);

        const newTracks: Track[] = [];
        for (let i = 0; i < trackCount; i++) {
            newTracks.push({
                index: i,
                available: true,
                lastDanmakuEndTime: 0
            });
        }
        setTracks(newTracks);
    }, []);

    useEffect(() => {
        initTracks();
        window.addEventListener('resize', initTracks);
        return () => window.removeEventListener('resize', initTracks);
    }, [initTracks]);

    useEffect(() => {
        if (visible) {
            addMockDanmaku();
        }
    }, [visible]);

    const addMockDanmaku = () => {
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
                setDanmakuList(prev => [...prev, danmaku]);
            }, index * 2000);
        });
    };

    const getAvailableTrack = useCallback((position: DanmakuPosition): Track | null => {
        if (tracks.length === 0) return null;

        let startIndex = 0;
        let endIndex = tracks.length;

        switch (position) {
            case "top":
                endIndex = Math.ceil(tracks.length / 3);
                break;
            case "bottom":
                startIndex = Math.floor(tracks.length * 2 / 3);
                break;
            case "middle":
            default:
                startIndex = Math.ceil(tracks.length / 3);
                endIndex = Math.floor(tracks.length * 2 / 3);
                break;
        }

        const availableTracks = tracks.slice(startIndex, endIndex).filter(track => track.available);
        if (availableTracks.length === 0) return null;

        return availableTracks[Math.floor(Math.random() * availableTracks.length)];
    }, [tracks]);

    const sendDanmaku = useCallback((content: string) => {
        if (!content.trim()) {
            Toast.show("弹幕内容不能为空");
            return;
        }

        if (containsSensitiveContent(content)) {
            Toast.show("弹幕内容包含敏感词，已过滤");
        }

        const danmaku = createDanmaku(content, selectedColor, selectedPosition);
        setDanmakuList(prev => [...prev, danmaku]);
    }, [selectedColor, selectedPosition]);

    useEffect(() => {
        if (!visible) {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            return;
        }

        const animate = (currentTime: number) => {
            if (lastTimeRef.current === 0) {
                lastTimeRef.current = currentTime;
            }

            const deltaTime = currentTime - lastTimeRef.current;
            lastTimeRef.current = currentTime;

            const container = containerRef.current;
            if (!container) {
                animationFrameRef.current = requestAnimationFrame(animate);
                return;
            }

            if (danmakuList.length > 0) {
                const newActiveList: DanmakuItem[] = [...activeDanmakuList];
                
                danmakuList.forEach(danmaku => {
                    if (!newActiveList.find(d => d.id === danmaku.id)) {
                        const track = getAvailableTrack(danmaku.position);
                        if (track) {
                            newActiveList.push(danmaku);
                            track.available = false;
                            
                            setTracks(prev => prev.map(t => 
                                t.index === track.index ? { ...t, available: false, lastDanmakuEndTime: currentTime } : t
                            ));
                        }
                    }
                });
                
                setActiveDanmakuList(newActiveList);
            }

            const containerWidth = container.clientWidth;
            const elementsToRemove: string[] = [];

            danmakuElementsRef.current.forEach((data, id) => {
                const { element, track } = data;
                const currentLeft = parseFloat(element.style.left) || containerWidth;
                const newLeft = currentLeft - (speed * deltaTime / 16);

                element.style.left = `${newLeft}px`;

                if (newLeft < -element.offsetWidth) {
                    elementsToRemove.push(id);
                    setTracks(prev => prev.map(t => 
                        t.index === track.index ? { ...t, available: true } : t
                    ));
                }
            });

            if (elementsToRemove.length > 0) {
                elementsToRemove.forEach(id => {
                    danmakuElementsRef.current.delete(id);
                });
                setActiveDanmakuList(prev => prev.filter(d => !elementsToRemove.includes(d.id)));
                setDanmakuList(prev => prev.filter(d => !elementsToRemove.includes(d.id)));
            }

            animationFrameRef.current = requestAnimationFrame(animate);
        };

        animationFrameRef.current = requestAnimationFrame(animate);

        return () => {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
        };
    }, [visible, danmakuList, activeDanmakuList, getAvailableTrack, speed]);

    const insertEmoji = useCallback((emoji: string) => {
        setShowEmojiPicker(false);
        return emoji;
    }, []);

    const toggleOpacity = useCallback(() => {
        setOpacity(prev => prev === 1 ? 0.5 : 1);
    }, []);

    return (
        <div className={style['danmaku-wrapper']}>
            <div 
                className={style['danmaku-container']}
                ref={containerRef}
                style={{ opacity }}
            >
                {activeDanmakuList.map(danmaku => {
                    const track = tracks.find(t => t.index === Math.floor(Math.random() * tracks.length));
                    const trackIndex = track?.index || 0;
                    
                    return (
                        <div
                            key={danmaku.id}
                            className={style['danmaku-item']}
                            style={{
                                color: danmaku.color,
                                top: `${trackIndex * 36 + 4}px`,
                                left: '100%',
                                fontSize: danmaku.isEmoji ? '24px' : '16px'
                            }}
                            ref={(el) => {
                                if (el && track) {
                                    danmakuElementsRef.current.set(danmaku.id, {
                                        element: el,
                                        startTime: performance.now(),
                                        track
                                    });
                                }
                            }}
                        >
                            {danmaku.content}
                        </div>
                    );
                })}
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
