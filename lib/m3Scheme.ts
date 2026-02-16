/**
 * Curated Material 3 Expressive reader themes (palette-matched from balanced-chess-matchmaker).
 * Each defines full surface, primary, secondary, tertiary, and on-surface roles in app/m3.css.
 */
export interface M3ExpressiveThemeMeta {
    id: "indigo" | "matcha" | "berry" | "ocean" | "ember" | "oled" | "daylight" | "sakura";
    name: string;
    tagline: string;
    mode: "dark" | "light";
    /** [surface, primary, tertiary] preview palette for swatch tiles */
    swatches: readonly [string, string, string];
    /** Default body reading ink for color picker fallback */
    readingInk: string;
}

export const M3_EXPRESSIVE_THEMES: readonly M3ExpressiveThemeMeta[] = [
    {
        id: "indigo",
        name: "Indigo Dusk",
        tagline: "Deep twilight slate & iris accents",
        mode: "dark",
        swatches: ["#111319", "#b8c6ff", "#7ce6b3"],
        readingInk: "#c0c4d6",
    },
    {
        id: "matcha",
        name: "Matcha Grove",
        tagline: "Forest moss & warm honey gold",
        mode: "dark",
        swatches: ["#0f1511", "#98dfa5", "#fbd184"],
        readingInk: "#bac9be",
    },
    {
        id: "berry",
        name: "Orchid Berry",
        tagline: "Plum obsidian & soft orchid",
        mode: "dark",
        swatches: ["#151018", "#f2b4ff", "#ffb880"],
        readingInk: "#cebcd4",
    },
    {
        id: "ocean",
        name: "Abyss Ocean",
        tagline: "Trench teal & bright cyan pearl",
        mode: "dark",
        swatches: ["#0e1416", "#7fd6e8", "#ffb59b"],
        readingInk: "#b7c8cd",
    },
    {
        id: "ember",
        name: "Ember Forge",
        tagline: "Warm espresso coal & amber glow",
        mode: "dark",
        swatches: ["#16120e", "#ffb870", "#8fd3c3"],
        readingInk: "#d6c3b5",
    },
    {
        id: "oled",
        name: "Midnight OLED",
        tagline: "True black pixels & neon lilac",
        mode: "dark",
        swatches: ["#000000", "#c6bfff", "#c6f06e"],
        readingInk: "#c4c4d2",
    },
    {
        id: "daylight",
        name: "Daylight Paper",
        tagline: "Crisp sunlit paper & cobalt ink",
        mode: "light",
        swatches: ["#f5f5fa", "#3b4db8", "#0b6e47"],
        readingInk: "#191b24",
    },
    {
        id: "sakura",
        name: "Sakura Bloom",
        tagline: "Soft petal paper & rosewood",
        mode: "light",
        swatches: ["#fdf6f8", "#9c3d74", "#2f6b4f"],
        readingInk: "#22191c",
    },
] as const;

export const NAMED_M3_THEMES: ReadonlySet<string> = new Set([
    "slatedark",
    "midnight",
    "forest",
    "oled",
    "espresso",
    "gray",
    "indigo",
    "matcha",
    "berry",
    "ocean",
    "ember",
    "daylight",
    "sakura",
]);

/**
 * M3 scheme class for a reader theme. Put it on a component's root element and
 * every `m3-*` role class inside re-derives for light / sepia / named themes
 * (see app/m3.css: .m3-scheme-light, .m3-scheme-sepia, .m3-theme-*).
 */
export function m3SchemeClass(isLight?: boolean, isSepia?: boolean, theme?: string | null): string {
    if (theme && NAMED_M3_THEMES.has(theme)) return `m3-theme-${theme}`;
    if (isSepia || theme === "sepia") return "m3-scheme-sepia";
    if (isLight || theme === "light") return "m3-scheme-light";
    return "";
}
