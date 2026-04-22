const sensitiveWords = [
    "色情", "赌博", "毒品", "暴力", "恐怖", "邪教",
    "傻逼", "草你妈", "操你妈", "妈的", "去死",
    "fuck", "shit", "bitch", "asshole", "cunt"
];

export function filterSensitiveContent(content: string): string {
    let filtered = content;
    
    sensitiveWords.forEach(word => {
        const regex = new RegExp(word, 'gi');
        filtered = filtered.replace(regex, '***');
    });
    
    return filtered;
}

export function containsSensitiveContent(content: string): boolean {
    return sensitiveWords.some(word => {
        const regex = new RegExp(word, 'gi');
        return regex.test(content);
    });
}

export const defaultEmojis = [
    "😀", "😂", "🤣", "😊", "😍", "🤔", "😎", "🥳",
    "👍", "👎", "❤️", "🔥", "🎉", "👏", "🙏", "💪",
    "🎵", "🎶", "🎸", "🎹", "🎺", "🥁", "🎻", "🎤"
];

export type DanmakuColor = 
    | "#FFFFFF" 
    | "#FF0000" 
    | "#00FF00" 
    | "#0000FF" 
    | "#FFFF00" 
    | "#FF00FF" 
    | "#00FFFF"
    | "#FF6600";

export type DanmakuPosition = "top" | "middle" | "bottom";

export interface DanmakuItem {
    id: string;
    content: string;
    color: DanmakuColor;
    position: DanmakuPosition;
    sendTime: number;
    isEmoji?: boolean;
}

export function createDanmaku(
    content: string,
    color: DanmakuColor = "#FFFFFF",
    position: DanmakuPosition = "middle"
): DanmakuItem {
    return {
        id: `danmaku_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        content: filterSensitiveContent(content),
        color,
        position,
        sendTime: Date.now(),
        isEmoji: defaultEmojis.some(emoji => content.includes(emoji))
    };
}

export function getRandomColor(): DanmakuColor {
    const colors: DanmakuColor[] = [
        "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", 
        "#FFFF00", "#FF00FF", "#00FFFF", "#FF6600"
    ];
    return colors[Math.floor(Math.random() * colors.length)];
}
