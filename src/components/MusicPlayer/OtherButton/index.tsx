import { useContext } from 'react';
import style from './index.module.scss';
import Playlist from './Playlist';
import PlayMode from './PlayMode';
import Volume from './Volume';
import { Icon } from '@/components';
import { FuncContext } from '@/containers';

import type { State } from '@/containers';

interface Props {
    isPlaying: boolean;
    playingItem: State['playingItem'];
    playlist: State['playlist'];
    playMode: State['playMode'];
    currentTime: number;
}

function OtherButton({ isPlaying, playingItem, playlist, playMode, currentTime }: Props) {
    const { toggleVisualizer } = useContext(FuncContext);

    return (
        <div className={style['other-button']}>
            <Playlist
                isPlaying={isPlaying}
                playingItem={playingItem}
                playlist={playlist}
                currentTime={currentTime}
            />
            <PlayMode playMode={playMode} />
            <Volume />
            <div className={style['visualizer-button']} onClick={toggleVisualizer} title="音乐可视化">
                <Icon type="icon-sound" />
            </div>
        </div>
    );
}

export default OtherButton;