import type { ReaderFontFamily } from "@/lib/readerTypes";

/** CSS font stack for each reader font choice (used by the reader and the font picker preview). */
export const FONT_FAMILY_MAP: Record<ReaderFontFamily, string> = {
    serif: 'var(--font-playfair), ui-serif, Georgia, serif',
    sans: 'var(--font-inter), ui-sans-serif, system-ui, sans-serif',
    merriweather: 'var(--font-merriweather), serif',
    roboto: 'var(--font-roboto), sans-serif',
    lora: 'var(--font-lora), serif',
    alegreya: 'Alegreya, serif',
    bookerly: 'Bookerly, serif',
    monospace: 'monospace',
    ebgaramond: '"EB Garamond", serif',
    crimsonpro: '"Crimson Pro", serif',
    georgia: 'Georgia, serif',
    verdana: 'Verdana, sans-serif',
    arial: 'Arial, sans-serif',
    timesnewroman: '"Times New Roman", serif',
    helvetica: 'Helvetica, sans-serif',
    tahoma: 'Tahoma, sans-serif',
    systemui: 'system-ui, sans-serif',
    trebuchetms: '"Trebuchet MS", sans-serif',
    couriernew: '"Courier New", monospace',
};
