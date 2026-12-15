import { useRef, type ComponentPropsWithoutRef } from 'react';

/**
 * Last touch/pen activation on any map target. When a tap changes the camera the
 * tapped target can leave the page, and WebKit then sends the compatibility click
 * to whatever target is now under the finger. A click shortly after a touch
 * activation that was never pressed on this target is that click, not a choice.
 */
let lastTouchActivation = -Infinity;
const RETARGETED_CLICK_MS = 800;

/** Touch/pen selection happens on release, including platforms without synthetic click. */
export function MapTarget({
  onActivate,
  canActivate,
  capture = true,
  ...props
}: ComponentPropsWithoutRef<'button'> & {
  onActivate: () => void;
  canActivate: () => boolean;
  /**
   * fixture 입력은 대상에서 pointer를 capture한다. NAVER는 false로 넘겨 대상 위에서
   * 시작한 드래그·핀치가 SDK 지도 이동으로 이어지게 한다.
   */
  capture?: boolean;
}) {
  const touch = useRef(false);
  const pressed = useRef(false);
  const start = useRef<{ id: number; x: number; y: number } | undefined>(
    undefined,
  );
  return (
    <button
      {...props}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        pressed.current = true;
        if (capture) event.currentTarget.setPointerCapture?.(event.pointerId);
        touch.current =
          event.pointerType === 'touch' || event.pointerType === 'pen';
        if (touch.current)
          start.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
          };
      }}
      onPointerUp={(event) => {
        const origin = start.current;
        start.current = undefined;
        if (
          origin &&
          origin.id === event.pointerId &&
          Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 6 &&
          canActivate()
        ) {
          lastTouchActivation = performance.now();
          onActivate();
        }
      }}
      // Layout can place another control under the released finger in WebKit.
      // Touch activation already happened on pointerup; suppress its retargeted click.
      onTouchEnd={(event) => event.preventDefault()}
      onPointerCancel={() => {
        start.current = undefined;
      }}
      onClick={(event) => {
        const wasPressed = pressed.current;
        pressed.current = false;
        if (event.detail !== 0 && touch.current) return;
        if (
          event.detail !== 0 &&
          !wasPressed &&
          performance.now() - lastTouchActivation < RETARGETED_CLICK_MS
        )
          return;
        if (canActivate() || event.detail === 0) onActivate();
      }}
    />
  );
}
