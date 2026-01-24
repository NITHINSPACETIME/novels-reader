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
