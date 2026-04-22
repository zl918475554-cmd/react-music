import { memo, useContext, useState } from 'react';
import style from './index.module.scss';
import { StateContext } from '@/containers';
import { useInterval } from '@/utils/hooks';
import music from '@/utils/music';
import { Danmaku, Icon, Tooltip } from '@/components';

import SongInformation from './SongInformation';
import ControlButton from './ControlButton';
import OtherButton from './OtherButton';
import ProgressBar from './ProgressBar';

function MusicPlayer() {

    const state = useContext(StateContext);
    const [currentTime, setCurrentTime] = useState(0);
    const [showDanmaku, setShowDanmaku] = useState(false);
    const { isPlaying, playMode, playlist, playingItem } = state;

    // 每 300 ms 更新一次当前播放时间
    useInterval(() => {
        const time = music().getCurrentTime();
        setCurrentTime(time);
    }, 300);

    const toggleDanmaku = () => {
        setShowDanmaku(!showDanmaku);
    };

    return (
        <div className={style['music-player']}>
            <Danmaku
                visible={showDanmaku}
                onToggle={toggleDanmaku}
            />
            
            <div className={style['danmaku-toggle']}>
                <Tooltip text={showDanmaku ? '关闭弹幕' : '开启弹幕'}>
                    <div 
                        className={style['danmaku-btn']}
                        onClick={toggleDanmaku}
                    >
                        <span className={style['danmaku-icon']}>
                            {showDanmaku ? '📺' : '💬'}
                        </span>
                    </div>
                </Tooltip>
            </div>

            <SongInformation
                playingItem={playingItem}
                currentTime={currentTime}
            />
            <ControlButton />
            <OtherButton
                isPlaying={isPlaying}
                playingItem={playingItem}
                playlist={playlist}
                playMode={playMode}
                currentTime={currentTime}
            />
            <ProgressBar
                playingItem={playingItem}
                currentTime={currentTime}
                setCurrentTime={setCurrentTime}
            />
        </div>
    );
}

export default memo(MusicPlayer);