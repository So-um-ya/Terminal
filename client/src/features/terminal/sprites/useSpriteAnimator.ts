/**
 * React hook for orchestrating SpriteAnimator lifecycle
 */

import { useEffect, useRef, useState } from 'react';
import { SpriteAnimator } from './SpriteAnimator';
import { getSpriteAnimation } from './spriteRegistry';
import type { SpriteAnimationName } from './spriteTypes';

export interface UseSpriteAnimatorOptions {
  animation?: SpriteAnimationName;
  fps?: number;
  loop?: boolean;
  paused?: boolean;
  onComplete?: () => void;
}

export function useSpriteAnimator(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  options: UseSpriteAnimatorOptions = {}
) {
  const {
    animation = 'loading',
    fps,
    loop,
    paused = false,
    onComplete,
  } = options;

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  const [frameIndex, setFrameIndex] = useState(0);
  const [animator, setAnimator] = useState<SpriteAnimator | null>(null);
  const animatorRef = useRef<SpriteAnimator | null>(null);

  // Initialize animator instance once on mount
  useEffect(() => {
    const initial = optionsRef.current;
    const compiledAnimation = getSpriteAnimation(initial.animation || 'loading');

    const instance = new SpriteAnimator({
      animation: compiledAnimation,
      fps: initial.fps,
      loop: initial.loop,
      paused: initial.paused,
      onComplete: initial.onComplete,
      onFrame: (idx) => setFrameIndex(idx),
    });

    animatorRef.current = instance;
    setAnimator(instance);

    return () => {
      instance.destroy();
      animatorRef.current = null;
      setAnimator(null);
    };
  }, []);

  // Canvas element attachment
  useEffect(() => {
    const el = canvasRef.current;
    if (animator && el) {
      animator.attachCanvas(el);
      if (!paused) {
        animator.start();
      }
    }
  }, [animator, canvasRef, paused]);

  // Reactive animation change
  useEffect(() => {
    if (animator) {
      const compiledAnimation = getSpriteAnimation(animation);
      animator.setAnimation(compiledAnimation);
      if (fps !== undefined) animator.setFps(fps);
      if (loop !== undefined) animator.setLoop(loop);
      animator.reset();
    }
  }, [animator, animation, fps, loop]);

  // Reactive FPS
  useEffect(() => {
    if (animator && fps !== undefined) {
      animator.setFps(fps);
    }
  }, [animator, fps]);

  // Reactive Loop
  useEffect(() => {
    if (animator && loop !== undefined) {
      animator.setLoop(loop);
    }
  }, [animator, loop]);

  // Reactive Paused
  useEffect(() => {
    if (animator) {
      animator.setPaused(paused);
    }
  }, [animator, paused]);

  // Reactive onComplete
  useEffect(() => {
    if (animator) {
      animator.setOnComplete(onComplete);
    }
  }, [animator, onComplete]);

  return {
    frameIndex,
    animator,
    reset: () => animatorRef.current?.reset(),
    pause: () => animatorRef.current?.setPaused(true),
    resume: () => animatorRef.current?.setPaused(false),
  };
}
