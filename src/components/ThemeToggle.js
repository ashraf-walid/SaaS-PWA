"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
    const { setTheme, resolvedTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);

    // Avoid hydration mismatch
    React.useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return <div className="w-10 h-10" />; // Placeholder to avoid layout shift
    }

    const isDark = resolvedTheme === "dark";

    return (
        <button
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="relative flex items-center justify-center w-10 h-10 rounded-full bg-secondary/50 hover:bg-secondary transition-all duration-300 border border-border/50 focus:outline-none focus:ring-2 focus:ring-primary/50"
            aria-label="Toggle theme"
        >
            <Sun 
                className={`h-[1.2rem] w-[1.2rem] transition-all text-amber-500 ${
                    isDark ? "-rotate-90 scale-0" : "rotate-0 scale-100"
                }`} 
            />
            <Moon 
                className={`absolute h-[1.2rem] w-[1.2rem] transition-all text-purple-400 ${
                    isDark ? "rotate-0 scale-100" : "rotate-90 scale-0"
                }`} 
            />
        </button>
    );
}
