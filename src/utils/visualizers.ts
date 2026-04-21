import type { AudioAnalysisData, VisualizationStyle } from './audioAnalysis';

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    life: number;
    maxLife: number;
}

interface RendererContext {
    ctx: CanvasRenderingContext2D;
    width: number;
    height: number;
    time: number;
}

class Visualizers {
    private particles: Particle[];
    private particleColors: string[];
    private glowIntensity: number;
    private currentStyle: VisualizationStyle | null;

    constructor() {
        this.particles = [];
        this.particleColors = [
            '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', 
            '#ffeaa7', '#dfe6e9', '#fd79a8', '#a29bfe',
            '#00b894', '#e17055', '#0984e3', '#6c5ce7'
        ];
        this.glowIntensity = 0;
        this.currentStyle = null;
    }

    /**
     * 频谱柱状图可视化
     */
    renderBars(context: RendererContext, data: AudioAnalysisData): void {
        const { ctx, width, height } = context;
        const { spectrum, energy, bassEnergy, isBeat } = data;
        
        const barCount = Math.min(spectrum.length, 128);
        const barWidth = width / barCount;
        const gap = barWidth * 0.2;
        
        const hue = (context.time * 50) % 360;
        const baseColor = `hsl(${hue}, 70%, 60%)`;
        const bassColor = `hsl(${hue}, 80%, 50%)`;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, width, height);
        
        for (let i = 0; i < barCount; i++) {
            const value = spectrum[Math.floor((i / barCount) * spectrum.length)];
            const barHeight = value * height * 0.8;
            
            const x = i * barWidth;
            const y = height - barHeight;
            
            const isBass = i < barCount * 0.15;
            const color = isBass ? bassColor : baseColor;
            
            const alpha = 0.5 + value * 0.5;
            ctx.fillStyle = isBeat && isBass 
                ? `rgba(255, 100, 100, ${alpha})` 
                : color;
            
            const shadowBlur = isBeat && isBass ? 15 : 5;
            ctx.shadowBlur = shadowBlur;
            ctx.shadowColor = color;
            
            ctx.fillRect(x + gap / 2, y, barWidth - gap, barHeight);
            
            ctx.fillStyle = `rgba(255, 255, 255, 0.3)`;
            const reflectHeight = barHeight * 0.3;
            ctx.fillRect(x + gap / 2, height, barWidth - gap, reflectHeight);
        }
        
        ctx.shadowBlur = 0;
    }

    /**
     * 波形图可视化
     */
    renderWave(context: RendererContext, data: AudioAnalysisData): void {
        const { ctx, width, height } = context;
        const { waveform, energy, isBeat } = data;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        ctx.fillRect(0, 0, width, height);
        
        const centerY = height / 2;
        const hue = (context.time * 30) % 360;
        
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        for (let layer = 0; layer < 3; layer++) {
            const offset = layer * 10;
            const alpha = 0.3 - layer * 0.1;
            const color = `hsl(${hue + layer * 30}, 70%, ${60 - layer * 10}%)`;
            
            ctx.strokeStyle = color;
            ctx.globalAlpha = alpha;
            ctx.shadowBlur = isBeat ? 20 : 10;
            ctx.shadowColor = color;
            
            ctx.beginPath();
            
            const points = Math.min(waveform.length, 256);
            const stepX = width / points;
            
            for (let i = 0; i <= points; i++) {
                const x = i * stepX;
                const waveIndex = Math.floor((i / points) * waveform.length);
                const value = waveform[waveIndex] || 0;
                
                const y = centerY + value * (height * 0.4) + Math.sin(context.time * 2 + i * 0.1) * 10;
                
                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            
            ctx.stroke();
        }
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        
        ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + energy * 0.05})`;
        ctx.beginPath();
        ctx.arc(width / 2, centerY, 50 + energy * 50, 0, Math.PI * 2);
        ctx.fill();
    }

    /**
     * 粒子效果可视化
     */
    renderParticles(context: RendererContext, data: AudioAnalysisData): void {
        const { ctx, width, height, time } = context;
        const { spectrum, energy, bassEnergy, isBeat, beatIntensity } = data;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.fillRect(0, 0, width, height);
        
        const centerX = width / 2;
        const centerY = height / 2;
        
        if (isBeat) {
            const particleCount = Math.floor(5 + beatIntensity * 20);
            for (let i = 0; i < particleCount; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 2 + Math.random() * 5 + beatIntensity * 5;
                
                this.particles.push({
                    x: centerX,
                    y: centerY,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    size: 3 + Math.random() * 8,
                    color: this.particleColors[Math.floor(Math.random() * this.particleColors.length)],
                    life: 1,
                    maxLife: 1
                });
            }
            
            const ringCount = Math.floor(8 + beatIntensity * 12);
            for (let i = 0; i < ringCount; i++) {
                const ringAngle = (i / ringCount) * Math.PI * 2;
                const ringSpeed = 1 + Math.random() * 3;
                const ringSize = 2 + Math.random() * 5;
                
                this.particles.push({
                    x: centerX + Math.cos(ringAngle) * 20,
                    y: centerY + Math.sin(ringAngle) * 20,
                    vx: Math.cos(ringAngle) * ringSpeed,
                    vy: Math.sin(ringAngle) * ringSpeed,
                    size: ringSize,
                    color: `hsl(${(time * 50 + i * 30) % 360}, 80%, 60%)`,
                    life: 1,
                    maxLife: 1
                });
            }
        }
        
        for (let i = 0; i < spectrum.length; i += 4) {
            const value = spectrum[i];
            if (value > 0.3) {
                const angle = (i / spectrum.length) * Math.PI * 2 + time;
                const distance = 100 + value * 200;
                
                this.particles.push({
                    x: centerX + Math.cos(angle) * distance,
                    y: centerY + Math.sin(angle) * distance,
                    vx: (Math.random() - 0.5) * 2,
                    vy: (Math.random() - 0.5) * 2,
                    size: 2 + value * 5,
                    color: `hsl(${i * 5 + (time * 50) % 360}, 70%, 60%)`,
                    life: 0.5,
                    maxLife: 0.5
                });
            }
        }
        
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.015;
            
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            
            const alpha = p.life / p.maxLife;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = p.color;
            
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        
        const hue = (time * 50) % 360;
        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 80);
        gradient.addColorStop(0, `hsla(${hue}, 70%, 60%, ${0.1 + energy * 0.3})`);
        gradient.addColorStop(0.5, `hsla(${hue}, 70%, 50%, ${0.05 + energy * 0.1})`);
        gradient.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 80, 0, Math.PI * 2);
        ctx.fill();
    }

    /**
     * 环形可视化
     */
    renderCircular(context: RendererContext, data: AudioAnalysisData): void {
        const { ctx, width, height, time } = context;
        const { spectrum, energy, bassEnergy, isBeat, beatIntensity } = data;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, width, height);
        
        const centerX = width / 2;
        const centerY = height / 2;
        const minDim = Math.min(width, height);
        const baseRadius = minDim * 0.2;
        
        const hue = (time * 30) % 360;
        
        const ringCount = 3;
        for (let ring = ringCount - 1; ring >= 0; ring--) {
            const ringRadius = baseRadius + ring * 40;
            const ringHue = (hue + ring * 60) % 360;
            
            ctx.strokeStyle = `hsla(${ringHue}, 70%, 50%, 0.1)`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        const points = Math.min(spectrum.length, 180);
        const angleStep = (Math.PI * 2) / points;
        
        for (let layer = 0; layer < 3; layer++) {
            const layerOffset = layer * 0.3;
            const layerHue = (hue + layer * 40) % 360;
            const layerAlpha = 0.8 - layer * 0.25;
            
            ctx.beginPath();
            ctx.strokeStyle = `hsla(${layerHue}, 70%, ${60 + layer * 10}%, ${layerAlpha})`;
            ctx.lineWidth = 3 - layer;
            ctx.lineCap = 'round';
            ctx.shadowBlur = isBeat ? 25 : 15;
            ctx.shadowColor = `hsla(${layerHue}, 70%, 60%, 0.8)`;
            
            for (let i = 0; i <= points; i++) {
                const spectrumIndex = Math.floor((i / points) * spectrum.length);
                const value = spectrum[spectrumIndex] || 0;
                const amplifiedValue = Math.pow(value, 0.7);
                
                const angle = i * angleStep - Math.PI / 2 + time * (0.5 + layer * 0.2) + layerOffset;
                const radius = baseRadius + layer * 20 + amplifiedValue * 150;
                
                const x = centerX + Math.cos(angle) * radius;
                const y = centerY + Math.sin(angle) * radius;
                
                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            
            ctx.closePath();
            ctx.stroke();
        }
        
        ctx.shadowBlur = 0;
        
        for (let i = 0; i < points; i += 2) {
            const spectrumIndex = Math.floor((i / points) * spectrum.length);
            const value = spectrum[spectrumIndex] || 0;
            
            if (value > 0.3) {
                const barHue = (hue + i * 2) % 360;
                const angle = i * angleStep - Math.PI / 2 + time * 0.5;
                
                const innerRadius = baseRadius + 10;
                const outerRadius = innerRadius + value * 120;
                
                const barWidth = angleStep * 0.6;
                
                ctx.strokeStyle = `hsla(${barHue}, 80%, 60%, ${0.3 + value * 0.5})`;
                ctx.lineWidth = 4;
                ctx.shadowBlur = 10;
                ctx.shadowColor = `hsla(${barHue}, 80%, 60%, 0.5)`;
                
                ctx.beginPath();
                ctx.arc(centerX, centerY, outerRadius, angle - barWidth / 2, angle + barWidth / 2);
                ctx.stroke();
                
                ctx.beginPath();
                ctx.arc(centerX, centerY, innerRadius + 10, angle - barWidth / 2, angle + barWidth / 2);
                ctx.stroke();
            }
        }
        
        ctx.shadowBlur = 0;
        
        const centerGradient = ctx.createRadialGradient(
            centerX, centerY, 0,
            centerX, centerY, baseRadius
        );
        centerGradient.addColorStop(0, `hsla(${hue}, 70%, 60%, ${0.1 + energy * 0.3})`);
        centerGradient.addColorStop(0.5, `hsla(${hue}, 70%, 50%, ${0.05 + energy * 0.1})`);
        centerGradient.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
        
        ctx.fillStyle = centerGradient;
        ctx.beginPath();
        ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
        ctx.fill();
        
        if (isBeat) {
            const beatRadius = baseRadius - 20 + beatIntensity * 30;
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.3 + beatIntensity * 0.3})`;
            ctx.lineWidth = 2 + beatIntensity * 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, beatRadius, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    /**
     * 3D 柱状图可视化
     */
    renderBars3D(context: RendererContext, data: AudioAnalysisData): void {
        const { ctx, width, height, time } = context;
        const { spectrum, energy, bassEnergy, isBeat } = data;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.fillRect(0, 0, width, height);
        
        const barCount = Math.min(spectrum.length, 64);
        const barWidth = width / barCount;
        const depth = 60;
        const perspective = 300;
        
        const hue = (time * 50) % 360;
        const vanishX = width / 2;
        const vanishY = height * 0.3;
        
        const sortedBars = [];
        for (let i = 0; i < barCount; i++) {
            const spectrumIndex = Math.floor((i / barCount) * spectrum.length);
            const value = spectrum[spectrumIndex] || 0;
            const barHeight = value * height * 0.6;
            
            const isBass = i < barCount * 0.15;
            const barHue = isBass ? (hue - 30 + 360) % 360 : (hue + i * 3) % 360;
            
            sortedBars.push({
                index: i,
                value,
                height: barHeight,
                hue: barHue,
                isBass
            });
        }
        
        sortedBars.sort((a, b) => {
            const centerOffsetA = Math.abs(a.index - barCount / 2);
            const centerOffsetB = Math.abs(b.index - barCount / 2);
            return centerOffsetB - centerOffsetA;
        });
        
        for (const bar of sortedBars) {
            const { index, value, height: barHeight, hue: barHue, isBass } = bar;
            const x = index * barWidth;
            const y = height - barHeight;
            
            const depthScale = perspective / (perspective + (width / 2 - (x + barWidth / 2)) * 0.5);
            const perspectiveOffsetX = (x + barWidth / 2 - vanishX) * (1 - depthScale);
            const perspectiveOffsetY = (y + barHeight / 2 - vanishY) * (1 - depthScale);
            
            const topX = x + perspectiveOffsetX;
            const topY = y + perspectiveOffsetY;
            const bottomX = x + perspectiveOffsetX * 1.5;
            const bottomY = height;
            
            const frontColor = `hsl(${barHue}, 70%, 55%)`;
            const topColor = `hsl(${barHue}, 70%, 70%)`;
            const sideColor = `hsl(${barHue}, 70%, 40%)`;
            
            const glowAmount = isBeat && isBass ? 20 : 8;
            ctx.shadowBlur = glowAmount * value;
            ctx.shadowColor = frontColor;
            
            ctx.fillStyle = frontColor;
            ctx.beginPath();
            ctx.moveTo(topX, topY);
            ctx.lineTo(topX + barWidth, topY);
            ctx.lineTo(bottomX + barWidth, bottomY);
            ctx.lineTo(bottomX, bottomY);
            ctx.closePath();
            ctx.fill();
            
            ctx.fillStyle = topColor;
            ctx.beginPath();
            ctx.moveTo(topX, topY);
            ctx.lineTo(topX + barWidth * 0.7, topY - barHeight * 0.1);
            ctx.lineTo(bottomX + barWidth * 0.7, bottomY - barHeight * 0.1);
            ctx.lineTo(bottomX, bottomY);
            ctx.closePath();
            ctx.fill();
            
            ctx.fillStyle = sideColor;
            ctx.beginPath();
            ctx.moveTo(topX + barWidth, topY);
            ctx.lineTo(topX + barWidth * 0.7, topY - barHeight * 0.1);
            ctx.lineTo(bottomX + barWidth * 0.7, bottomY - barHeight * 0.1);
            ctx.lineTo(bottomX + barWidth, bottomY);
            ctx.closePath();
            ctx.fill();
            
            const highlightIntensity = 0.3 + value * 0.5;
            ctx.fillStyle = `rgba(255, 255, 255, ${highlightIntensity})`;
            ctx.fillRect(topX + 2, topY, barWidth * 0.3, 3);
        }
        
        ctx.shadowBlur = 0;
        
        if (energy > 0.5) {
            const floorGradient = ctx.createLinearGradient(0, height * 0.8, 0, height);
            floorGradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
            floorGradient.addColorStop(1, `rgba(${Math.sin(hue) * 50 + 50}, ${Math.cos(hue) * 50 + 50}, 255, ${energy * 0.2})`);
            ctx.fillStyle = floorGradient;
            ctx.fillRect(0, height * 0.8, width, height * 0.2);
        }
    }

    /**
     * 镜像效果可视化
     */
    renderMirror(context: RendererContext, data: AudioAnalysisData): void {
        const { ctx, width, height, time } = context;
        const { spectrum, waveform, energy, isBeat, beatIntensity } = data;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(0, 0, width, height);
        
        const centerX = width / 2;
        const centerY = height / 2;
        const hue = (time * 40) % 360;
        
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, centerX, height);
        ctx.clip();
        
        this.renderMirrorSide(ctx, 0, centerX, height, spectrum, waveform, hue, time, isBeat, beatIntensity, false);
        
        ctx.restore();
        
        ctx.save();
        ctx.beginPath();
        ctx.rect(centerX, 0, centerX, height);
        ctx.clip();
        
        ctx.translate(centerX * 2, 0);
        ctx.scale(-1, 1);
        
        this.renderMirrorSide(ctx, 0, centerX, height, spectrum, waveform, (hue + 180) % 360, time, isBeat, beatIntensity, true);
        
        ctx.restore();
        
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 + energy * 0.2})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(centerX, 0);
        ctx.lineTo(centerX, height);
        ctx.stroke();
        
        if (isBeat) {
            const flashAlpha = 0.1 + beatIntensity * 0.2;
            ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
            ctx.fillRect(0, 0, width, height);
        }
    }

    private renderMirrorSide(
        ctx: CanvasRenderingContext2D,
        offsetX: number,
        width: number,
        height: number,
        spectrum: number[],
        waveform: number[],
        hue: number,
        time: number,
        isBeat: boolean,
        beatIntensity: number,
        isRight: boolean
    ): void {
        const barCount = Math.min(spectrum.length, 64);
        const barWidth = width / barCount;
        const centerY = height / 2;
        
        for (let i = 0; i < barCount; i++) {
            const spectrumIndex = Math.floor((i / barCount) * spectrum.length);
            const value = spectrum[spectrumIndex] || 0;
            const barHeight = value * centerY * 0.8;
            
            const x = offsetX + i * barWidth;
            const barHue = (hue + i * 2) % 360;
            
            const isBass = i < barCount * 0.15;
            const glowIntensity = (isBeat && isBass) ? 20 + beatIntensity * 15 : 8;
            
            ctx.shadowBlur = glowIntensity * value;
            ctx.shadowColor = `hsl(${barHue}, 70%, 60%)`;
            
            const gradient = ctx.createLinearGradient(x, centerY - barHeight, x, centerY + barHeight);
            gradient.addColorStop(0, `hsl(${barHue}, 80%, 65%)`);
            gradient.addColorStop(0.5, `hsl(${barHue}, 70%, 55%)`);
            gradient.addColorStop(1, `hsla(${barHue}, 60%, 45%, 0.5)`);
            
            ctx.fillStyle = gradient;
            ctx.fillRect(x + 1, centerY - barHeight, barWidth - 2, barHeight * 2);
            
            ctx.fillStyle = `rgba(255, 255, 255, ${0.2 + value * 0.3})`;
            ctx.fillRect(x + 1, centerY - barHeight, barWidth - 2, 3);
        }
        
        ctx.shadowBlur = 0;
        
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        
        for (let layer = 0; layer < 2; layer++) {
            const layerHue = (hue + layer * 60) % 360;
            const alpha = 0.6 - layer * 0.3;
            const offset = layer * 5;
            
            ctx.strokeStyle = `hsla(${layerHue}, 70%, 60%, ${alpha})`;
            ctx.shadowBlur = 10;
            ctx.shadowColor = `hsla(${layerHue}, 70%, 60%, 0.5)`;
            
            ctx.beginPath();
            
            const points = Math.min(waveform.length, 128);
            const stepX = width / points;
            
            for (let i = 0; i <= points; i++) {
                const waveIndex = Math.floor((i / points) * waveform.length);
                const value = waveform[waveIndex] || 0;
                
                const x = offsetX + i * stepX;
                const y = centerY + value * (height * 0.35) + Math.sin(time * 2 + i * 0.1) * 10 + offset;
                
                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            
            ctx.stroke();
        }
        
        ctx.shadowBlur = 0;
    }

    /**
     * 完全清除画布并重置所有 Canvas 状态
     */
    private clearCanvas(ctx: CanvasRenderingContext2D, width: number, height: number): void {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    }

    /**
     * 主渲染函数
     */
    render(
        style: VisualizationStyle,
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        data: AudioAnalysisData,
        time: number
    ): void {
        if (this.currentStyle !== style) {
            this.clearCanvas(ctx, width, height);
            this.currentStyle = style;
        }
        
        const context: RendererContext = { ctx, width, height, time };
        
        switch (style) {
            case 'bars':
                this.renderBars(context, data);
                break;
            case 'wave':
                this.renderWave(context, data);
                break;
            case 'particles':
                this.renderParticles(context, data);
                break;
            case 'circular':
                this.renderCircular(context, data);
                break;
            case 'bars3d':
                this.renderBars3D(context, data);
                break;
            case 'mirror':
                this.renderMirror(context, data);
                break;
            default:
                this.renderBars(context, data);
        }
    }

    /**
     * 重置状态
     */
    reset(): void {
        this.particles = [];
        this.currentStyle = null;
    }
}

export default (() => {
    let instance: Visualizers;
    return () => instance || (instance = new Visualizers());
})();

export type { VisualizationStyle };
