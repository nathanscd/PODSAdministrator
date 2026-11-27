export const isReactComponent = (component: any) => {
  if (typeof component !== "function") return false;
  return (
    typeof component.prototype?.isReactComponent === "object" ||
    /^[A-Z]/.test(component.name || "") ||
    component.$$typeof != null
  );
};
