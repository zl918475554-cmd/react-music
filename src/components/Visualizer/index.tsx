import { memo, useRef, useEffect, useState, useCallback } from 'react';
import style from './index.module.scss';
import music from '@/utils/music';
import getFreqData from '@/utils/getFreqData';
import audioAnalysis, { type AudioAnalysisData, type VisualizationStyle } from '@/utils/audioAnalysis';
import visualizers from '@/utils/visualizers';
import { Icon } from '@/components';

const VISUALIZATION_STYLES: { key: VisualizationStyle; label: string; icon: string }[] = [
    { key: 'bars', label: '柱状图', icon: 'icon-bar-chart' },
    { key: 'wave', label: '波形图', icon: 'icon-wave' },
    { key: 'particles', label: '粒子', icon: 'icon-particle' },
    { key: 'circular', label: '环形', icon: 'icon-circle' },
    { key: 'bars3d', label: '3D柱', icon: 'icon-3d' },
    { key: 'mirror', label: '镜像', icon: 'icon-mirror' },
];

interface Props {
    visible: boolean;
    onClose: () => void;
}

function Visualizer({ visible, onClose }: Props) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animationRef = useRef<number>(0);
    const startTimeRef = useRef<number>(performance.now());
    const [currentStyle, setCurrentStyle] = useState<VisualizationStyle>('bars');
    const currentStyleRef = useRef<VisualizationStyle>('bars');
    const [showStyleSelector, setShowStyleSelector] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);

    const analyzeAudio = useCallback((): AudioAnalysisData | null => {
        const playingItem = (music() as any).playingItem;
        if (!playingItem || !playingItem.abuffer) {
            return null;
        }

        const spectrum = getFreqData(playingItem.abuffer);
        const analyzer = audioAnalysis();
        
        const energyData = analyzer.calculateEnergy(spectrum);
        const currentTime = performance.now();
        const beatResult = analyzer.detectBeat(energyData.total, currentTime);
        const waveform = analyzer.generateWaveform(spectrum);

        return {
            spectrum,
            waveform,
            energy: energyData.total,
            bassEnergy: energyData.bass,
            midEnergy: energyData.mid,
            highEnergy: energyData.high,
            isBeat: beatResult.isBeat,
            beatIntensity: beatResult.intensity,
            averageEnergy: analyzer.getAverageEnergy()
        };
    }, []);

    const renderLoop = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const data = analyzeAudio();
        const time = (performance.now() - startTimeRef.current) / 1000;

        if (data) {
            visualizers().render(
                currentStyleRef.current,
                ctx,
                canvas.width,
                canvas.height,
                data,
                time
            );
            setIsPlaying(true);
        } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            const hue = (time * 30) % 360;
            const centerX = canvas.width / 2;
            const centerY = canvas.height / 2;
            const pulse = Math.sin(time * 2) * 0.2 + 0.8;
            
            ctx.strokeStyle = `hsla(${hue}, 70%, 60%, ${0.3 * pulse})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, 50 * pulse, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.fillStyle = `hsla(${hue}, 70%, 60%, ${0.1 * pulse})`;
            ctx.beginPath();
            ctx.arc(centerX, centerY, 30 * pulse, 0, Math.PI * 2);
            ctx.fill();
            
            setIsPlaying(false);
        }

        animationRef.current = requestAnimationFrame(renderLoop);
    }, [analyzeAudio]);

    const handleResize = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        }
    }, []);

    useEffect(() => {
        if (!visible) {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
            return;
        }

        handleResize();
        startTimeRef.current = performance.now();
        animationRef.current = requestAnimationFrame(renderLoop);
        
        window.addEventListener('resize', handleResize);

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
            window.removeEventListener('resize', handleResize);
        };
    }, [visible, renderLoop, handleResize]);

    useEffect(() => {
        currentStyleRef.current = currentStyle;
        visualizers().reset();
        audioAnalysis().reset();
        startTimeRef.current = performance.now();
    }, [currentStyle]);

    const currentStyleInfo = VISUALIZATION_STYLES.find(s => s.key === currentStyle);

    return (
        <div className={`${style['visualizer-container']} ${visible ? style.visible : ''}`}>
            <div className={style['visualizer-header']}>
                <div className={style['title-section']}>
                    <Icon className={style['title-icon']} icon="icon-music" />
                    <span className={style['visualizer-title']}>音乐可视化</span>
                    {isPlaying && (
                        <span className={style['playing-indicator']}>
                            <span className={style['dot']}></span>
                            <span className={style['dot']}></span>
                            <span className={style['dot']}></span>
                        </span>
                    )}
                </div>
                
                <div className={style['controls-section']}>
                    <div className={`${style['style-selector']} ${showStyleSelector ? style.open : ''}`}>
                        <button
                            className={style['style-button']}
                            onClick={() => setShowStyleSelector(!showStyleSelector)}
                            title="切换可视化风格"
                        >
                            <Icon icon={currentStyleInfo?.icon || 'icon-bar-chart'} />
                            <span className={style['style-label']}>{currentStyleInfo?.label || '柱状图'}</span>
                            <Icon icon="icon-arrow-down" className={style['arrow-icon']} />
                        </button>
                        
                        {showStyleSelector && (
                            <div className={style['style-dropdown']}>
                                {VISUALIZATION_STYLES.map(styleItem => (
                                    <button
                                        key={styleItem.key}
                                        className={`${style['style-option']} ${currentStyle === styleItem.key ? style.active : ''}`}
                                        onClick={() => {
                                            setCurrentStyle(styleItem.key);
                                            setShowStyleSelector(false);
                                        }}
                                    >
                                        <Icon icon={styleItem.icon} />
                                        <span>{styleItem.label}</span>
                                        {currentStyle === styleItem.key && (
                                            <Icon icon="icon-check" className={style['check-icon']} />
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    
                    <button
                        className={style['close-button']}
                        onClick={onClose}
                        title="关闭可视化"
                    >
                        <Icon icon="icon-close" />
                    </button>
                </div>
            </div>
            
            <div className={style['canvas-wrapper']}>
                <canvas
                    ref={canvasRef}
                    className={style['visualizer-canvas']}
                    style={{
                        width: '100%',
                        height: '100%'
                    }}
                />
                
                {!isPlaying && (
                    <div className={style['no-audio-overlay']}>
                        <Icon icon="icon-music" className={style['no-audio-icon']} />
                        <p>播放音乐以开始可视化效果</p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default memo(Visualizer);
