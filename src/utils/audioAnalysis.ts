export interface AudioAnalysisData {
    spectrum: number[];
    waveform: number[];
    energy: number;
    bassEnergy: number;
    midEnergy: number;
    highEnergy: number;
    isBeat: boolean;
    beatIntensity: number;
    averageEnergy: number;
}

export type VisualizationStyle = 'bars' | 'wave' | 'particles' | 'circular' | 'bars3d' | 'mirror';

class AudioAnalyzer {
    private energyHistory: number[];
    private historySize: number;
    private beatThreshold: number;
    private beatCooldown: number;
    private lastBeatTime: number;

    constructor() {
        this.energyHistory = [];
        this.historySize = 43;
        this.beatThreshold = 1.3;
        this.beatCooldown = 150;
        this.lastBeatTime = 0;
    }

    /**
     * 计算不同频段的能量
     */
    calculateEnergy(spectrum: number[]): { bass: number; mid: number; high: number; total: number } {
        const length = spectrum.length;
        
        const bassIndex = Math.floor(length * 0.15);
        const midIndex = Math.floor(length * 0.5);
        
        let bass = 0, mid = 0, high = 0, total = 0;
        
        for (let i = 0; i < length; i++) {
            const value = spectrum[i];
            total += value;
            
            if (i < bassIndex) {
                bass += value;
            } else if (i < midIndex) {
                mid += value;
            } else {
                high += value;
            }
        }
        
        return {
            bass: bass / bassIndex,
            mid: mid / (midIndex - bassIndex),
            high: high / (length - midIndex),
            total: total / length
        };
    }

    /**
     * 检测节奏（Beat Detection）
     * 使用简单的能量阈值法
     */
    detectBeat(currentEnergy: number, time: number): { isBeat: boolean; intensity: number } {
        this.energyHistory.push(currentEnergy);
        
        if (this.energyHistory.length > this.historySize) {
            this.energyHistory.shift();
        }
        
        if (this.energyHistory.length < this.historySize) {
            return { isBeat: false, intensity: 0 };
        }
        
        const average = this.energyHistory.reduce((sum, val) => sum + val, 0) / this.energyHistory.length;
        const variance = this.energyHistory.reduce((sum, val) => sum + Math.pow(val - average, 2), 0) / this.energyHistory.length;
        const stdDev = Math.sqrt(variance);
        
        const threshold = average + this.beatThreshold * stdDev;
        const isBeat = currentEnergy > threshold && time - this.lastBeatTime > this.beatCooldown;
        
        let intensity = 0;
        if (isBeat) {
            this.lastBeatTime = time;
            intensity = Math.min((currentEnergy - average) / Math.max(stdDev, 0.01), 2);
        }
        
        return { isBeat, intensity };
    }

    /**
     * 获取平均能量
     */
    getAverageEnergy(): number {
        if (this.energyHistory.length === 0) return 0;
        return this.energyHistory.reduce((sum, val) => sum + val, 0) / this.energyHistory.length;
    }

    /**
     * 重置分析器状态
     */
    reset(): void {
        this.energyHistory = [];
        this.lastBeatTime = 0;
    }

    /**
     * 生成波形数据
     */
    generateWaveform(spectrum: number[]): number[] {
        const length = spectrum.length;
        const waveform = new Array(length);
        
        for (let i = 0; i < length; i++) {
            const angle = (i / length) * Math.PI * 4;
            waveform[i] = Math.sin(angle) * 0.3 + spectrum[i] * 0.7;
        }
        
        return waveform;
    }
}

export default (() => {
    let instance: AudioAnalyzer;
    return () => instance || (instance = new AudioAnalyzer());
})();
