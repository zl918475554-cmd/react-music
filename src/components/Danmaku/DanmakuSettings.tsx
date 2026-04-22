import style from './DanmakuSettings.module.scss';
import type { DanmakuColor, DanmakuPosition } from '@/utils/danmaku';
import classNames from 'classnames';

interface Props {
    selectedColor: DanmakuColor;
    selectedPosition: DanmakuPosition;
    speed: number;
    onColorChange: (color: DanmakuColor) => void;
    onPositionChange: (position: DanmakuPosition) => void;
    onSpeedChange: (speed: number) => void;
}

const colors: DanmakuColor[] = [
    "#FFFFFF", "#FF0000", "#00FF00", "#0000FF",
    "#FFFF00", "#FF00FF", "#00FFFF", "#FF6600"
];

const colorNames: Record<DanmakuColor, string> = {
    "#FFFFFF": "白色",
    "#FF0000": "红色",
    "#00FF00": "绿色",
    "#0000FF": "蓝色",
    "#FFFF00": "黄色",
    "#FF00FF": "紫色",
    "#00FFFF": "青色",
    "#FF6600": "橙色"
};

const positions: { value: DanmakuPosition; label: string }[] = [
    { value: "top", label: "顶部" },
    { value: "middle", label: "中间" },
    { value: "bottom", label: "底部" }
];

function DanmakuSettings({
    selectedColor,
    selectedPosition,
    speed,
    onColorChange,
    onPositionChange,
    onSpeedChange
}: Props) {
    return (
        <div className={style['settings-panel']}>
            <div className={style['settings-section']}>
                <div className={style['section-title']}>弹幕颜色</div>
                <div className={style['color-picker']}>
                    {colors.map(color => (
                        <div
                            key={color}
                            className={classNames(
                                style['color-option'],
                                selectedColor === color && style.active
                            )}
                            style={{ backgroundColor: color }}
                            onClick={() => onColorChange(color)}
                            title={colorNames[color]}
                        >
                            {selectedColor === color && (
                                <span className={style['check-icon']}>✓</span>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <div className={style['settings-section']}>
                <div className={style['section-title']}>弹幕位置</div>
                <div className={style['position-picker']}>
                    {positions.map(pos => (
                        <div
                            key={pos.value}
                            className={classNames(
                                style['position-option'],
                                selectedPosition === pos.value && style.active
                            )}
                            onClick={() => onPositionChange(pos.value)}
                        >
                            {pos.label}
                        </div>
                    ))}
                </div>
            </div>

            <div className={style['settings-section']}>
                <div className={style['section-title']}>
                    弹幕速度: {speed}
                </div>
                <div className={style['speed-picker']}>
                    <input
                        type="range"
                        min="2"
                        max="16"
                        value={speed}
                        onChange={(e) => onSpeedChange(Number(e.target.value))}
                        className={style['speed-slider']}
                    />
                    <div className={style['speed-labels']}>
                        <span>慢</span>
                        <span>快</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DanmakuSettings;
