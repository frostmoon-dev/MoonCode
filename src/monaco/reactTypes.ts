/**
 * Minimal React typings so the sample workspace's TSX type-checks without
 * shipping @types/react into the browser. Enough for hooks, props and JSX.
 */
export const REACT_TYPES = `
declare module 'react' {
  export type ReactNode = string | number | boolean | null | undefined | JSX.Element | ReactNode[];
  export type SetStateAction<S> = S | ((prev: S) => S);
  export type Dispatch<A> = (value: A) => void;
  export function useState<S>(initial: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T;
  export function useCallback<T extends (...args: any[]) => any>(fn: T, deps: readonly unknown[]): T;
  export function useRef<T>(initial: T): { current: T };
  export interface ChangeEvent<T = Element> { target: T & { value: string; checked: boolean } }
  export interface MouseEvent<T = Element> { target: T; preventDefault(): void; stopPropagation(): void }
  export type FC<P = {}> = (props: P & { children?: ReactNode }) => JSX.Element | null;
}
declare module 'react/jsx-runtime' {
  export const jsx: any;
  export const jsxs: any;
  export const Fragment: any;
}
declare module 'react-dom/client' {
  export function createRoot(el: Element): { render(node: any): void; unmount(): void };
}
declare namespace JSX {
  interface Element { readonly __jsx?: true }
  interface ElementChildrenAttribute { children: {} }
  interface IntrinsicAttributes { key?: string | number }
  interface IntrinsicElements {
    [tag: string]: {
      className?: string;
      onClick?: (e: import('react').MouseEvent<any>) => void;
      onChange?: (e: import('react').ChangeEvent<any>) => void;
      [attr: string]: any;
    };
  }
}
`;
