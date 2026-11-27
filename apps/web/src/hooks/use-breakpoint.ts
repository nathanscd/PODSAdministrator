import * as React from "react";

export function useBreakpoint(breakpoint: "sm" | "md" | "lg" | "xl" | "2xl" = "lg") {
  const map = { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 } as const;
  const [matches, setMatches] = React.useState(false);
  React.useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${map[breakpoint]}px)`);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [breakpoint]);
  return matches;
}
